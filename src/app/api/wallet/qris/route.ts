import { NextResponse } from "next/server";
import { assertValidPin, getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

// QR Payload formats:
// 1. MEW:USER:<email>:<amount?>
// 2. MEW:MERCHANT:<merchantName>:<city>:<amount?>
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const rawPayload = String(body?.qrPayload || "").trim();
    const amount = Math.round(Number(body?.amount || 0));
    const pin = body?.pin;

    const pinErr = assertValidPin(user, pin);
    if (pinErr) return NextResponse.json({ error: pinErr }, { status: 403 });

    if (user.frozen) {
      return NextResponse.json({ error: "Kartu sedang dibekukan." }, { status: 403 });
    }
    if (!Number.isFinite(amount) || amount < 1000) {
      return NextResponse.json({ error: "Minimal pembayaran QRIS Rp 1.000." }, { status: 400 });
    }

    const db = await getDb();
    const refCode = generateRefCode();
    const now = Date.now();
    const txOutId = generateId("tx");

    let targetEmail: string | null = null;
    let merchantName = rawPayload;
    let city = "Indonesia";

    if (rawPayload.startsWith("MEW:USER:")) {
      const parts = rawPayload.split(":");
      targetEmail = (parts[2] || "").trim().toLowerCase();
    } else if (rawPayload.startsWith("MEW:MERCHANT:")) {
      const parts = rawPayload.split(":");
      merchantName = parts[2] || "Merchant QRIS";
      city = parts[3] || "Indonesia";
    } else if (rawPayload.startsWith("mewalletin:")) {
      targetEmail = rawPayload.replace("mewalletin:", "").trim().toLowerCase();
    }

    await withTx(async (tx) => {
      const fresh = (await queryOne<{ balance: number; frozen: number }>(
        "SELECT balance, frozen FROM users WHERE id = ?",
        [user.id],
        tx
      ))!;
      if (fresh.frozen) throw new Error("FROZEN");
      if (Number(fresh.balance) < amount) throw new Error("INSUFFICIENT");

      if (targetEmail) {
        const recipient = await queryOne<UserRow>(
          "SELECT * FROM users WHERE lower(email) = ?",
          [targetEmail],
          tx
        );
        if (!recipient) throw new Error("NOT_FOUND");
        if (recipient.id === user.id) throw new Error("SELF");

        await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [amount, user.id], tx);
        await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [amount, recipient.id], tx);

        const meta = JSON.stringify({ method: "QRIS P2P", recipientEmail: recipient.email });
        const insertSql = `
          INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'success', 0, ?, ?)
        `;
        await runSql(insertSql, [txOutId, refCode, user.id, "qris_out", `QRIS ke ${recipient.name}`, recipient.name, -amount, meta, now], tx);
        await runSql(insertSql, [generateId("tx"), refCode, recipient.id, "qris_in", `QRIS dari ${user.name}`, user.name, amount, meta, now], tx);
      } else {
        await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [amount, user.id], tx);
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'qris_out', ?, ?, ?, 0, 'success', 0, ?, ?)`,
          [
            txOutId,
            refCode,
            user.id,
            `Bayar QRIS ${merchantName}`,
            merchantName,
            -amount,
            JSON.stringify({ method: "QRIS Merchant", merchant: merchantName, city }),
            now,
          ],
          tx
        );
      }
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    const payload = await getWalletPayload(updatedUser);
    const receipt = payload.transactions.find((t) => (t as { id: string }).id === txOutId);
    return NextResponse.json({ ok: true, receipt, wallet: payload });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "INSUFFICIENT") return NextResponse.json({ error: "Saldo tidak cukup." }, { status: 400 });
      if (err.message === "NOT_FOUND") return NextResponse.json({ error: "Pemilik kode QR tidak ditemukan." }, { status: 404 });
      if (err.message === "SELF") return NextResponse.json({ error: "Tidak bisa membayar ke QR akun sendiri." }, { status: 400 });
    }
    return NextResponse.json({ error: "Gagal memproses pembayaran QRIS." }, { status: 500 });
  }
}
