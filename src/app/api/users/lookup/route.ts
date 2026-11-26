import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, queryAll } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  if (q.length < 3) {
    return NextResponse.json({ users: [] });
  }
  const db = await getDb();
  const rows = await queryAll<{ id: string; name: string; email: string; phone: string }>(
    `SELECT id, name, email, phone
     FROM users
     WHERE id != ? AND (lower(email) LIKE ? OR phone LIKE ? OR lower(name) LIKE ?)
     LIMIT 6`,
    [user.id, `%${q}%`, `%${q}%`, `%${q}%`],
    db
  );
  return NextResponse.json({ users: rows });
}
