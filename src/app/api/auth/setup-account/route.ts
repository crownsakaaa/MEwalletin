import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getAuthState } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { generateCardNumber, generateId, generateRefCode, hashSecret } from "@/lib/crypto";
import { evaluatePassword } from "@/lib/password";

export async function POST(req: Request) {
  const state = await getAuthState();
  if (!state.user && !state.clerkProfile) {
    return NextResponse.json({ error: "Sesi tidak ditemukan. Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body?.name || state.clerkProfile?.name || state.user?.name || "").trim();
    const phone = String(body?.phone || "").trim().replace(/\s+/g, "");
    const birthDate = String(body?.birthDate || "").trim();
    const password = String(body?.password || "");
    const pin = String(body?.pin || "");
    const goalName = String(body?.goalName || "").trim();
    const goalTarget = Math.round(Number(body?.goalTarget || 0));

    if (name.length < 2) {
      return NextResponse.json({ error: "Nama lengkap minimal 2 huruf." }, { status: 400 });
    }
    if (!/^08\d{7,12}$/.test(phone)) {
      return NextResponse.json(
        { error: "Nomor HP harus diawali 08 dan terdiri dari 9–14 digit." },
        { status: 400 }
      );
    }
    if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      return NextResponse.json({ error: "Format tanggal lahir tidak valid." }, { status: 400 });
    }
    if (password || !state.user) {
      const pwEval = evaluatePassword(password);
      if (!pwEval.isValid) {
        return NextResponse.json({ error: pwEval.message }, { status: 400 });
      }
    }
    if (!/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: "PIN transaksi harus 6 digit angka." }, { status: 400 });
    }

    const db = await getDb();
    const currentUserId = state.user?.id || "";

    const existingPhone = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE phone = ? AND id != ?",
      [phone, currentUserId],
      db
    );
    if (existingPhone) {
      return NextResponse.json(
        { error: "Nomor HP ini sudah digunakan akun lain." },
        { status: 409 }
      );
    }

    const now = Date.now();
    let userId = currentUserId;

    if (state.user) {
      if (password.length >= 6) {
        await runSql(
          `UPDATE users
           SET name = ?, phone = ?, birth_date = ?, password_hash = ?, pin_hash = ?, setup_completed = 1
           WHERE id = ?`,
          [name, phone, birthDate || null, hashSecret(password), hashSecret(pin), state.user.id],
          db
        );
      } else {
        await runSql(
          `UPDATE users
           SET name = ?, phone = ?, birth_date = ?, pin_hash = ?, setup_completed = 1
           WHERE id = ?`,
          [name, phone, birthDate || null, hashSecret(pin), state.user.id],
          db
        );
      }
    } else if (state.clerkProfile) {
      const email = state.clerkProfile.email.toLowerCase();
      if (!email) {
        return NextResponse.json(
          { error: "Akun Clerk tidak memiliki alamat email." },
          { status: 400 }
        );
      }

      userId = generateId("usr");
      const securityCode = String(100 + Math.floor(Math.random() * 900));
      const passwordHash =
        password.length >= 6 ? hashSecret(password) : hashSecret(randomBytes(24).toString("hex"));

      await runSql(
        `INSERT INTO users (id, name, email, phone, password_hash, pin_hash, balance, card_number, card_cvv, card_expiry, frozen, theme, lang, clerk_id, setup_completed, birth_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 100000, ?, ?, '11/30', 0, 'dark', 'id', ?, 1, ?, ?)`,
        [
          userId,
          name,
          email,
          phone,
          passwordHash,
          hashSecret(pin),
          generateCardNumber(),
          securityCode,
          state.clerkProfile.clerkId,
          birthDate || null,
          now,
        ],
        db
      );

      await runSql(
        `INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
         VALUES (?, ?, ?, 'topup', 'Bonus Selamat Datang', 'MEwalletin', 100000, 0, 'success', 0, '{}', ?)`,
        [generateId("tx"), generateRefCode(), userId, now],
        db
      );
    }

    if (goalName.length >= 2 && Number.isFinite(goalTarget) && goalTarget >= 10000) {
      await runSql(
        `INSERT INTO savings_goals (id, user_id, name, target_amount, current_amount, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`,
        [generateId("sav"), userId, goalName, goalTarget, now],
        db
      );
    }

    return NextResponse.json({ ok: true, userId });
  } catch {
    return NextResponse.json({ error: "Gagal menyelesaikan setup akun." }, { status: 500 });
  }
}
