import { NextResponse } from "next/server";
import { getDb, queryOne, runSql } from "@/lib/db";
import { generateCardNumber, generateId, generateRefCode, hashSecret } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = String(body?.phone || "").trim().replace(/\s+/g, "");
    const password = String(body?.password || "");
    const pin = String(body?.pin || "");
    const quickSetup = Boolean(body?.quickSetup);

    if (name.length < 2) {
      return NextResponse.json({ error: "Nama lengkap minimal 2 huruf." }, { status: 400 });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: "Format email belum benar." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Kata sandi minimal 6 karakter." }, { status: 400 });
    }

    if (!quickSetup) {
      if (!/^08\d{7,12}$/.test(phone)) {
        return NextResponse.json(
          { error: "Nomor HP harus diawali 08 dan terdiri dari 9–14 digit." },
          { status: 400 }
        );
      }
      if (!/^\d{6}$/.test(pin)) {
        return NextResponse.json({ error: "PIN transaksi harus 6 digit angka." }, { status: 400 });
      }
    }

    const db = await getDb();
    const existingEmail = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE lower(email) = ?",
      [email],
      db
    );
    if (existingEmail) {
      return NextResponse.json(
        { error: "Email ini sudah terdaftar. Silakan masuk atau pakai email lain." },
        { status: 409 }
      );
    }

    if (!quickSetup) {
      const existingPhone = await queryOne<{ id: string }>(
        "SELECT id FROM users WHERE phone = ?",
        [phone],
        db
      );
      if (existingPhone) {
        return NextResponse.json(
          { error: "Nomor HP ini sudah terdaftar. Silakan masuk atau pakai nomor lain." },
          { status: 409 }
        );
      }
    }

    const id = generateId("usr");
    const securityCode = String(100 + Math.floor(Math.random() * 900));
    const expiry = "11/30";
    const tempPhone = quickSetup ? `pending_${id}` : phone;
    const tempPin = quickSetup ? hashSecret("000000") : hashSecret(pin);
    const setupDone = quickSetup ? 0 : 1;
    const now = Date.now();

    await runSql(
      `INSERT INTO users (id, name, email, phone, password_hash, pin_hash, balance, card_number, card_cvv, card_expiry, frozen, theme, lang, setup_completed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 100000, ?, ?, ?, 0, 'dark', 'id', ?, ?)`,
      [
        id,
        name,
        email,
        tempPhone,
        hashSecret(password),
        tempPin,
        generateCardNumber(),
        securityCode,
        expiry,
        setupDone,
        now,
      ],
      db
    );

    await runSql(
      `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
       VALUES (?, ?, ?, 'topup', 'Bonus Selamat Datang', 'MEwalletin', 100000, 0, 'success', 0, '{}', ?)`,
      [generateId("tx"), generateRefCode(), id, now],
      db
    );

    const token = await createSession(id);
    await setSessionCookie(token);

    return NextResponse.json({ ok: true, userId: id, needsSetup: quickSetup });
  } catch {
    return NextResponse.json({ error: "Gagal mendaftarkan akun." }, { status: 500 });
  }
}
