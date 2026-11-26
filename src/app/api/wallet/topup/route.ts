import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { TOPUP_CHANNELS } from "@/lib/constants";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const channelId = String(body?.channelId || "bca");
    const amount = Math.round(Number(body?.amount || 0));

    const channel = TOPUP_CHANNELS.find((c) => c.id === channelId);
    if (!channel) {
      return NextResponse.json({ error: "Metode top up tidak valid." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount < 1000 || amount > 10000000) {
      return NextResponse.json(
        { error: "Nominal top up harus antara Rp 1.000 hingga Rp 10.000.000." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const refCode = generateRefCode();
    const vaNumber = `${channel.code}${user.phone.replace(/^0/, "62")}`;
    const txId = generateId("tx");
    const now = Date.now();

    await withTx(async (tx) => {
      await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [amount, user.id], tx);
      await runSql(
        `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
         VALUES (?, ?, ?, 'topup', ?, ?, ?, ?, 'success', 0, ?, ?)`,
        [
          txId,
          refCode,
          user.id,
          `Top Up ${channel.name}`,
          channel.name,
          amount,
          channel.fee,
          JSON.stringify({ channel: channel.name, channelType: channel.type, vaNumber }),
          now,
        ],
        tx
      );
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    const payload = await getWalletPayload(updatedUser);
    const receipt = payload.transactions.find((t) => (t as { id: string }).id === txId);
    return NextResponse.json({ ok: true, receipt, wallet: payload });
  } catch {
    return NextResponse.json({ error: "Gagal memproses top up." }, { status: 500 });
  }
}
