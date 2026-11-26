import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/crypto";
import { getWalletPayload } from "@/lib/wallet";

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  try {
    const body = await req.json();
    const db = await getDb();

    if (body?.type === "profile") {
      const name = String(body?.name || "").trim();
      if (name.length < 2) return NextResponse.json({ error: "Nama minimal 2 huruf." }, { status: 400 });
      await runSql("UPDATE users SET name = ? WHERE id = ?", [name, user.id], db);
    } else if (body?.type === "password") {
      const current = String(body?.currentPassword || "");
      const next = String(body?.newPassword || "");
      if (!verifySecret(current, user.password_hash)) {
        return NextResponse.json({ error: "Kata sandi sekarang salah." }, { status: 400 });
      }
      if (next.length < 6) {
        return NextResponse.json({ error: "Kata sandi baru minimal 6 karakter." }, { status: 400 });
      }
      await runSql("UPDATE users SET password_hash = ? WHERE id = ?", [hashSecret(next), user.id], db);
    } else if (body?.type === "pin") {
      const current = String(body?.currentPin || "");
      const next = String(body?.newPin || "");
      if (!verifySecret(current, user.pin_hash)) {
        return NextResponse.json({ error: "PIN saat ini salah." }, { status: 400 });
      }
      if (!/^\d{6}$/.test(next)) {
        return NextResponse.json({ error: "PIN baru harus 6 digit angka." }, { status: 400 });
      }
      await runSql("UPDATE users SET pin_hash = ? WHERE id = ?", [hashSecret(next), user.id], db);
    } else if (body?.type === "prefs") {
      const theme = ["dark", "light", "system"].includes(body?.theme) ? body.theme : user.theme;
      const lang = ["id", "en"].includes(body?.lang) ? body.lang : user.lang;
      await runSql("UPDATE users SET theme = ?, lang = ? WHERE id = ?", [theme, lang, user.id], db);
    } else {
      return NextResponse.json({ error: "Jenis pengaturan tidak valid." }, { status: 400 });
    }

    const updated = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
    return NextResponse.json({ ok: true, wallet: await getWalletPayload(updated) });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 500 });
  }
}
