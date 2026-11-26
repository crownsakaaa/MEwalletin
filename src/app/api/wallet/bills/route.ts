import { NextResponse } from "next/server";
import { assertValidPin, getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { BILL_CATEGORIES } from "@/lib/constants";
import { generateId, generatePlnToken, generateRefCode } from "@/lib/crypto";
import { getWalletPayload, withTx } from "@/lib/wallet";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const categoryId = String(body?.categoryId || "");
    const providerId = String(body?.providerId || "");
    const customerNo = String(body?.customerNo || "").trim();
    const optionIndex = Number(body?.optionIndex ?? -1);
    const customAmount = Math.round(Number(body?.amount || 0));
    const pin = body?.pin;

    const pinErr = assertValidPin(user, pin);
    if (pinErr) return NextResponse.json({ error: pinErr }, { status: 403 });

    if (user.frozen) {
      return NextResponse.json({ error: "Kartu sedang dibekukan." }, { status: 403 });
    }

    const cat = BILL_CATEGORIES.find((c) => c.id === categoryId);
    const prov = cat?.providers.find((p) => p.id === providerId);
    if (!cat || !prov) {
      return NextResponse.json({ error: "Kategori atau penyedia tagihan tidak valid." }, { status: 400 });
    }

    if (cat.inputType === "tel" && !/^08\d{7,12}$/.test(customerNo)) {
      return NextResponse.json({ error: "Nomor HP harus diawali 08 (9–14 digit)." }, { status: 400 });
    }
    if (cat.inputType === "numeric" && !/^\d{6,16}$/.test(customerNo)) {
      return NextResponse.json({ error: "Nomor pelanggan harus 6–16 digit angka." }, { status: 400 });
    }
    if (cat.inputType === "email" && !/^\S+@\S+\.\S+$/.test(customerNo)) {
      return NextResponse.json({ error: "Masukkan email akun yang valid." }, { status: 400 });
    }

    let baseAmount = customAmount;
    let planLabel = prov.name;
    if (prov.options && prov.options.length > 0) {
      const opt = prov.options[optionIndex];
      if (!opt) return NextResponse.json({ error: "Pilih nominal atau paket terlebih dahulu." }, { status: 400 });
      baseAmount = opt.amount;
      planLabel = `${prov.name} (${opt.label})`;
    } else if (!Number.isFinite(baseAmount) || baseAmount < 10000) {
      return NextResponse.json({ error: "Minimal tagihan Rp 10.000." }, { status: 400 });
    }

    const totalDebit = baseAmount + cat.fee;
    const token = prov.id === "pln-token" ? generatePlnToken() : undefined;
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
         VALUES (?, ?, ?, 'bill', ?, ?, ?, ?, 'success', 0, ?, ?)`,
        [
          txId,
          refCode,
          user.id,
          planLabel,
          prov.name,
          -totalDebit,
          cat.fee,
          JSON.stringify({ category: cat.name, provider: prov.name, customerNo, nominal: baseAmount, token }),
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
      return NextResponse.json({ error: "Saldo tidak cukup untuk membayar tagihan." }, { status: 400 });
    }
    return NextResponse.json({ error: "Gagal memproses pembayaran tagihan." }, { status: 500 });
  }
}
