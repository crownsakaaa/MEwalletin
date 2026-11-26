import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { CURRENCIES, CurrencyCode, FALLBACK_RATES } from "@/lib/constants";
import { generateId, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

async function fetchLiveRate(code: CurrencyCode): Promise<number> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/IDR", {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      const rate = data?.rates?.[code];
      if (typeof rate === "number" && rate > 0) {
        return 1 / rate;
      }
    }
  } catch {
    // use fallback
  }
  return FALLBACK_RATES[code];
}

export async function GET() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/IDR", {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      const rates: Record<string, number> = { ...FALLBACK_RATES };
      for (const c of CURRENCIES) {
        const r = data?.rates?.[c.code];
        if (typeof r === "number" && r > 0) {
          rates[c.code] = Number((1 / r).toFixed(2));
        }
      }
      return NextResponse.json({ rates, source: "open.er-api.com (live)" });
    }
  } catch {
    // ignore
  }
  return NextResponse.json({ rates: FALLBACK_RATES, source: "Kurs Referensi Lokal" });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const action = String(body?.action || "buy");
    const currency = String(body?.currency || "USD").toUpperCase() as CurrencyCode;

    if (!CURRENCIES.some((c) => c.code === currency)) {
      return NextResponse.json({ error: "Mata uang tidak didukung." }, { status: 400 });
    }

    const rate = await fetchLiveRate(currency);
    const db = await getDb();
    const now = Date.now();

    if (action === "buy") {
      const idrAmount = Math.round(Number(body?.amountIdr || 0));
      if (!Number.isFinite(idrAmount) || idrAmount < 10000) {
        return NextResponse.json({ error: "Minimal tukar valas Rp 10.000." }, { status: 400 });
      }
      const foreignAmount = Math.round((idrAmount / rate) * 100) / 100;
      await withTx(async (tx) => {
        const fresh = (await queryOne<{ balance: number; frozen: number }>(
          "SELECT balance, frozen FROM users WHERE id = ?",
          [user.id],
          tx
        ))!;
        if (fresh.frozen) throw new Error("FROZEN");
        if (Number(fresh.balance) < idrAmount) throw new Error("INSUFFICIENT");

        await runSql("UPDATE users SET balance = balance - ? WHERE id = ?", [idrAmount, user.id], tx);
        await runSql(
          `INSERT INTO fx_balances (user_id, currency, amount)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id, currency) DO UPDATE SET amount = ROUND(amount + excluded.amount, 2)`,
          [user.id, currency, foreignAmount],
          tx
        );

        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'fx_buy', ?, ?, ?, 0, 'success', 1, ?, ?)`,
          [
            generateId("tx"),
            generateRefCode(),
            user.id,
            `Tukar IDR ke ${currency}`,
            `+${foreignAmount.toFixed(2)} ${currency}`,
            -idrAmount,
            JSON.stringify({ currency, foreignAmount, rate: Math.round(rate) }),
            now,
          ],
          tx
        );
      });
    } else if (action === "sell") {
      await withTx(async (tx) => {
        const row = await queryOne<{ amount: number }>(
          "SELECT amount FROM fx_balances WHERE user_id = ? AND currency = ?",
          [user.id, currency],
          tx
        );
        const owned = Number(row?.amount ?? 0);
        if (owned <= 0) throw new Error("NO_FX");
        const idrProceeds = Math.floor(owned * rate);
        await runSql("UPDATE fx_balances SET amount = 0 WHERE user_id = ? AND currency = ?", [user.id, currency], tx);
        await runSql("UPDATE users SET balance = balance + ? WHERE id = ?", [idrProceeds, user.id], tx);
        await runSql(
          `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
           VALUES (?, ?, ?, 'fx_sell', ?, ?, ?, 0, 'success', 1, ?, ?)`,
          [
            generateId("tx"),
            generateRefCode(),
            user.id,
            `Jual ${currency} ke IDR`,
            `${owned.toFixed(2)} ${currency}`,
            idrProceeds,
            JSON.stringify({ currency, foreignAmount: owned, rate: Math.round(rate) }),
            now,
          ],
          tx
        );
      });
    } else {
      return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
    }

    const updatedUser = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    return NextResponse.json({ ok: true, wallet: await getWalletPayload(updatedUser) });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "INSUFFICIENT") return NextResponse.json({ error: "Saldo IDR tidak cukup." }, { status: 400 });
      if (err.message === "NO_FX") return NextResponse.json({ error: "Saldo valas kosong." }, { status: 400 });
      if (err.message === "FROZEN") return NextResponse.json({ error: "Kartu dibekukan." }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memproses valas." }, { status: 500 });
  }
}
