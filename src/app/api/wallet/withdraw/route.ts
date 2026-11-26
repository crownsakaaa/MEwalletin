import { NextResponse } from "next/server";
import { assertValidPin, getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { WITHDRAW_BANKS } from "@/lib/constants";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const bankId = String(body?.bankId || "");
    const accountNumber = String(body?.accountNumber || "").trim().replace(/\D/g, "");
    const accountName = String(body?.accountName || user.name).trim();
    const amount = Math.round(Number(body?.amount || 0));
    const pin = body?.pin;

    const pinErr = assertValidPin(user, pin);
    if (pinErr) return NextResponse.json({ error: pinErr }, { status: 403 });

    if (user.frozen) {
      return NextResponse.json({ error: "Kartu sedang dibekukan." }, { status: 403 });
    }

    const bank = WITHDRAW_BANKS.find((b) => b.id === bankId);
    if (!bank) return NextResponse.json({ error: "Pilih bank tujuan." }, { status: 400 });
    if (accountNumber.length < 8 || accountNumber.length > 18) {
      return NextResponse.json({ error: "Nomor rekening harus 8–18 digit." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount < 1000) {
      return NextResponse.json({ error: "Minimal tarik dana Rp 1.000." }, { status: 400 });
    }

    const totalDebit = amount + bank.fee;
    const db = await getDb();
    const txId = generateId("tx");
    const refCode = generateRefCode();
    const now = Date.now();

    await withTx(async (tx) => {
      const fresh = (await queryOne<{ balance: number; frozen: number }>(
        "SELECT balance, frozen FROM users WHERE id = ?",
        [user.id],
        tx
      ))!;
      if (fresh.frozen) throw new Error("FROZEN");
      if (Number(fresh.balance) < totalDebit) throw new Error("INSUFFICIENT");

      await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [totalDebit, user.id], tx);
      await runSql(
        `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
         VALUES (?, ?, ?, 'withdraw', ?, ?, ?, ?, 'success', 0, ?, ?)`,
        [
          txId,
          refCode,
          user.id,
          `Tarik Dana ke ${bank.name}`,
          `${bank.name} ••••${accountNumber.slice(-4)}`,
          -totalDebit,
          bank.fee,
          JSON.stringify({ bank: bank.name, accountNumber, accountName, nominal: amount }),
          now,
        ],
        tx
      );
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    const payload = await getWalletPayload(updatedUser);
    const receipt = payload.transactions.find((t) => (t as { id: string }).id === txId);
    return NextResponse.json({ ok: true, receipt, wallet: payload });
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT") {
      return NextResponse.json({ error: "Saldo tidak cukup termasuk biaya admin." }, { status: 400 });
    }
    return NextResponse.json({ error: "Gagal memproses tarik dana." }, { status: 500 });
  }
}
