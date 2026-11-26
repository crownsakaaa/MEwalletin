import { NextResponse } from "next/server";
import { getDb, queryOne } from "@/lib/db";
import { verifySecret } from "@/lib/crypto";
import { createSession, setSessionCookie, UserRow } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier || body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!identifier || !password) {
      return NextResponse.json({ error: "Isi email atau nomor HP dan kata sandi." }, { status: 400 });
    }

    const db = await getDb();
    const user = await queryOne<UserRow>(
      "SELECT * FROM users WHERE lower(email) = ? OR phone = ?",
      [identifier, identifier],
      db
    );

    if (!user || !verifySecret(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Email/nomor HP atau kata sandi salah." },
        { status: 401 }
      );
    }

    const token = await createSession(user.id);
    await setSessionCookie(token);

    return NextResponse.json({ ok: true, userId: user.id });
  } catch {
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 500 });
  }
}
