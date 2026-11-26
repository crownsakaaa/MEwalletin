import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { STAKING_POOLS } from "@/lib/constants";
import { generateId, generateRefCode } from "@/lib/crypto";
import { calcAccrued, getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const symbol = String(body?.symbol || "").toUpperCase();
    const action = String(body?.action || "stake");
    const amount = Math.round(Number(body?.amount || 0));

    const pool = STAKING_POOLS.find((p) => p.symbol === symbol);
    if (!pool) return NextResponse.json({ error: "Pool kripto tidak ditemukan." }, { status: 400 });
    if (!Number.isFinite(amount) || amount < 10000) {
      return NextResponse.json({ error: "Minimal nominal Rp 10.000." }, { status: 400 });
    }

    const db = await getDb();
    const now = Date.now();

    await withTx(async (tx) => {
      const fresh = (await queryOne<{ balance: number; frozen: number }>(
        "SELECT balance, frozen FROM users WHERE id = ?",
        [user.id],
        tx
      ))!;
      const pos = await queryOne<{ principal: number; apy: number; updated_at: number }>(
        "SELECT principal, apy, updated_at FROM staking_positions WHERE user_id = ? AND symbol = ?",
        [user.id, pool.symbol],
        tx
      );

      const accrued = pos ? calcAccrued(Number(pos.principal), pool.apy, Number(pos.updated_at)) : 0;
      const totalAvailable = Number(pos?.principal ?? 0) + accrued;

      if (action === "stake") {
        if (fresh.frozen) throw new Error("FROZEN");
        if (Number(fresh.balance) < amount) throw new Error("INSUFFICIENT");
        await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [amount, user.id], tx);
        const newPrincipal = totalAvailable + amount;
        await runSql(
          `INSERT INTO staking_positions (user_id, symbol, principal, apy, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, symbol) DO UPDATE SET principal = excluded.principal, updated_at = excluded.updated_at`,
          [user.id, pool.symbol, newPrincipal, pool.apy, now],
          tx
        );
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'stake_in', ?, ?, ?, 0, 'success', 1, ?, ?)`,
          [generateId("tx"), generateRefCode(), user.id, `Stake ${pool.symbol}`, `${pool.name} (${pool.apy}% APY)`, -amount, JSON.stringify({ symbol: pool.symbol }), now],
          tx
        );
      } else {
        if (totalAvailable < amount) throw new Error("STAKE_LOW");
        await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [amount, user.id], tx);
        const newPrincipal = Math.max(0, totalAvailable - amount);
        await runSql(
          `INSERT INTO staking_positions (user_id, symbol, principal, apy, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, symbol) DO UPDATE SET principal = excluded.principal, updated_at = excluded.updated_at`,
          [user.id, pool.symbol, newPrincipal, pool.apy, now],
          tx
        );
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'stake_out', ?, ?, ?, 0, 'success', 1, ?, ?)`,
          [generateId("tx"), generateRefCode(), user.id, `Unstake ${pool.symbol}`, pool.name, amount, JSON.stringify({ symbol: pool.symbol }), now],
          tx
        );
      }
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    return NextResponse.json({ ok: true, wallet: await getWalletPayload(updatedUser) });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "INSUFFICIENT") return NextResponse.json({ error: "Saldo tidak cukup." }, { status: 400 });
      if (err.message === "STAKE_LOW") return NextResponse.json({ error: "Saldo staking tidak mencukupi." }, { status: 400 });
      if (err.message === "FROZEN") return NextResponse.json({ error: "Kartu dibekukan." }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memproses staking." }, { status: 500 });
  }
}
