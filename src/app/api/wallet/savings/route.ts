import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const db = await getDb();

    if (action === "create") {
      const name = String(body?.name || "").trim();
      const targetAmount = Math.round(Number(body?.targetAmount || 0));
      if (name.length < 2) return NextResponse.json({ error: "Nama kantong minimal 2 huruf." }, { status: 400 });
      if (!Number.isFinite(targetAmount) || targetAmount < 10000) {
        return NextResponse.json({ error: "Target minimal Rp 10.000." }, { status: 400 });
      }
      await runSql(
        "INSERT INTO savings_goals (id, user_id, name, target_amount, current_amount, created_at) VALUES (?, ?, ?, ?, 0, ?)",
        [generateId("sav"), user.id, name, targetAmount, Date.now()],
        db
      );
      return NextResponse.json({ ok: true, wallet: await getWalletPayload(user) });
    }

    const goalId = String(body?.goalId || "");
    const amount = Math.round(Number(body?.amount || 0));
    if (!Number.isFinite(amount) || amount < 1000) {
      return NextResponse.json({ error: "Minimal nominal Rp 1.000." }, { status: 400 });
    }

    const goal = await queryOne<{ id: string; name: string; current_amount: number }>(
      "SELECT * FROM savings_goals WHERE id = ? AND user_id = ?",
      [goalId, user.id],
      db
    );
    if (!goal) return NextResponse.json({ error: "Target tabungan tidak ditemukan." }, { status: 404 });

    await withTx(async (tx) => {
      const fresh = (await queryOne<{ balance: number; frozen: number }>(
        "SELECT balance, frozen FROM users WHERE id = ?",
        [user.id],
        tx
      ))!;

      if (action === "deposit") {
        if (fresh.frozen) throw new Error("FROZEN");
        if (Number(fresh.balance) < amount) throw new Error("INSUFFICIENT");
        await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [amount, user.id], tx);
        await runSql("UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ?", [amount, goal.id], tx);
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'savings_in', ?, ?, ?, 0, 'success', 1, '{}', ?)`,
          [generateId("tx"), generateRefCode(), user.id, `Tabung ke ${goal.name}`, goal.name, -amount, Date.now()],
          tx
        );
      } else if (action === "withdraw") {
        const freshGoal = (await queryOne<{ current_amount: number }>(
          "SELECT current_amount FROM savings_goals WHERE id = ?",
          [goal.id],
          tx
        ))!;
        if (Number(freshGoal.current_amount) < amount) throw new Error("GOAL_LOW");
        await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [amount, user.id], tx);
        await runSql("UPDATE savings_goals SET current_amount = current_amount - ? WHERE id = ?", [amount, goal.id], tx);
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'savings_out', ?, ?, ?, 0, 'success', 1, '{}', ?)`,
          [generateId("tx"), generateRefCode(), user.id, `Tarik dari ${goal.name}`, goal.name, amount, Date.now()],
          tx
        );
      } else {
        throw new Error("BAD_ACTION");
      }
    });

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    return NextResponse.json({ ok: true, wallet: await getWalletPayload(updatedUser) });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "INSUFFICIENT") return NextResponse.json({ error: "Saldo utama tidak cukup." }, { status: 400 });
      if (err.message === "GOAL_LOW") return NextResponse.json({ error: "Saldo tabungan tidak cukup." }, { status: 400 });
      if (err.message === "FROZEN") return NextResponse.json({ error: "Kartu dibekukan." }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memproses tabungan." }, { status: 500 });
  }
}
