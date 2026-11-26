import type { Transaction } from "@libsql/client";
import { getDb, queryAll } from "./db";
import { UserRow } from "./auth";
import { STAKING_POOLS } from "./constants";
import type { TransactionItem, WalletData } from "@/types/wallet";

export async function withTx<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    const res = await fn(tx);
    await tx.commit();
    return res;
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    try {
      tx.close();
    } catch {
      // ignore close errors
    }
  }
}

export function calcAccrued(principal: number, apy: number, updatedAt: number): number {
  if (!principal || principal <= 0) return 0;
  const elapsedMs = Math.max(0, Date.now() - updatedAt);
  const yearMs = 365.25 * 86400_000;
  return Math.floor((principal * (apy / 100) * elapsedMs) / yearMs);
}

export async function getWalletPayload(user: UserRow): Promise<WalletData> {
  const db = await getDb();

  const [txRows, savingsRows, fxRows, stakeRows, contactRows] = await Promise.all([
    queryAll<Record<string, unknown>>(
      `SELECT id, ref_code, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at
       FROM transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 100`,
      [user.id],
      db
    ),
    queryAll<Record<string, unknown>>(
      `SELECT id, name, target_amount, current_amount, created_at
       FROM savings_goals
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [user.id],
      db
    ),
    queryAll<{ currency: string; amount: number }>(
      "SELECT currency, amount FROM fx_balances WHERE user_id = ? AND amount > 0",
      [user.id],
      db
    ),
    queryAll<{ symbol: string; principal: number; apy: number; updated_at: number }>(
      "SELECT symbol, principal, apy, updated_at FROM staking_positions WHERE user_id = ?",
      [user.id],
      db
    ),
    queryAll<Record<string, unknown>>(
      `SELECT u.id, u.name, u.email, u.phone, MAX(t.created_at) AS last_sent_at
       FROM transactions t
       JOIN users u
         ON (
           lower(json_extract(t.metadata, '$.recipientEmail')) = lower(u.email)
           OR (json_extract(t.metadata, '$.recipientEmail') IS NULL AND t.counterparty = u.name)
         )
       WHERE t.user_id = ?
         AND t.type = 'transfer_out'
         AND u.id != ?
       GROUP BY u.id
       ORDER BY last_sent_at DESC
       LIMIT 10`,
      [user.id, user.id],
      db
    ),
  ]);

  const transactions: TransactionItem[] = txRows.map((row) => ({
    id: String(row.id),
    ref_code: String(row.ref_code),
    type: String(row.type) as TransactionItem["type"],
    title: String(row.title),
    counterparty: String(row.counterparty),
    amount: Number(row.amount),
    fee: Number(row.fee),
    status: String(row.status),
    is_internal: Number(row.is_internal),
    created_at: Number(row.created_at),
    metadata: (() => {
      try {
        return JSON.parse(String(row.metadata || "{}")) as Record<string, unknown>;
      } catch {
        return {};
      }
    })(),
  }));

  const savings = savingsRows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    target_amount: Number(row.target_amount),
    current_amount: Number(row.current_amount),
    created_at: Number(row.created_at),
  }));

  const fx: Record<string, number> = {};
  for (const r of fxRows) {
    fx[String(r.currency)] = Number(Number(r.amount).toFixed(2));
  }

  const stakeMap = new Map(stakeRows.map((s) => [String(s.symbol), s]));
  const staking = STAKING_POOLS.map((pool) => {
    const pos = stakeMap.get(pool.symbol);
    const principal = Number(pos?.principal ?? 0);
    const accrued = pos ? calcAccrued(principal, pool.apy, Number(pos.updated_at)) : 0;
    return {
      symbol: pool.symbol,
      name: pool.name,
      apy: pool.apy,
      color: pool.color,
      principal,
      accrued,
      total: principal + accrued,
    };
  });

  const contacts = contactRows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
  }));

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      balance: Number(user.balance),
      cardNumber: user.card_number,
      securityCode: user.card_cvv,
      cardExpiry: user.card_expiry,
      frozen: Boolean(user.frozen),
      theme: user.theme,
      lang: user.lang,
      birthDate: user.birth_date || null,
    },
    transactions,
    savings,
    fx,
    staking,
    contacts,
  };
}
