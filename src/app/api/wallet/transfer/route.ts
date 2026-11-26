import { NextResponse } from "next/server";
import { assertValidPin, getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const recipientQuery = String(body?.recipient || "").trim().toLowerCase();
    const amount = Math.round(Number(body?.amount || 0));
    const note = String(body?.note || "").trim().slice(0, 80);
    const pin = body?.pin;

    const pinErr = assertValidPin(user, pin);
    if (pinErr) return NextResponse.json({ error: pinErr }, { status: 403 });

    if (user.frozen) {
      return NextResponse.json(
        { error: "Kartu sedang dibekukan. Aktifkan di menu Kartu untuk transaksi keluar." },
        { status: 403 }
      );
    }
    if (!Number.isFinite(amount) || amount < 1000) {
      return NextResponse.json({ error: "Minimal transfer Rp 1.000." }, { status: 400 });
    }

    const db = await getDb();
    const recipient = await queryOne<UserRow>(
      "SELECT * FROM users WHERE lower(email) = ? OR phone = ?",
      [recipientQuery, recipientQuery],
      db
    );

    if (!recipient) {
      return NextResponse.json(
        { error: "Akun penerima tidak ditemukan. Periksa email atau nomor HP." },
        { status: 404 }
      );
    }
    if (recipient.id === user.id) {
      return NextResponse.json({ error: "Tidak bisa transfer ke akun sendiri." }, { status: 400 });
    }

    const refCode = generateRefCode();
    const now = Date.now();
    const meta = JSON.stringify({
      recipientEmail: recipient.email,
      recipientPhone: recipient.phone,
      senderEmail: user.email,
      note: note || "-",
    });

    const result = await withTx(async (tx) => {
      const freshSender = (await queryOne<{ balance: number; frozen: number }>(
        "SELECT balance, frozen FROM users WHERE id = ?",
        [user.id],
        tx
      ))!;
      if (freshSender.frozen) throw new Error("FROZEN");
      if (Number(freshSender.balance) < amount) throw new Error("INSUFFICIENT");

      await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [amount, user.id], tx);
      await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [amount, recipient.id], tx);

      const txOutId = generateId("tx");
      const txInId = generateId("tx");
      const insertSql = `
        INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'success', 0, ?, ?)
      `;

      await runSql(insertSql, [txOutId, refCode, user.id, "transfer_out", `Kirim ke ${recipient.name}`, recipient.name, -amount, meta, now], tx);
      await runSql(insertSql, [txInId, refCode, recipient.id, "transfer_in", `Terima dari ${user.name}`, user.name, amount, meta, now], tx);

      return txOutId;
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    const payload = await getWalletPayload(updatedUser);
    const receipt = payload.transactions.find((t) => (t as { id: string }).id === result);

    return NextResponse.json({ ok: true, receipt, wallet: payload });
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT") {
      return NextResponse.json({ error: "Saldo tidak cukup." }, { status: 400 });
    }
    if (err instanceof Error && err.message === "FROZEN") {
      return NextResponse.json({ error: "Kartu sedang dibekukan." }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memproses transfer." }, { status: 500 });
  }
}
