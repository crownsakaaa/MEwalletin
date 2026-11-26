import { createClient, type Client, type InArgs } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import { hashSecret, generateId, generateRefCode } from "./crypto";

export type DbExecutor = Pick<Client, "execute">;

function resolveLocalDbPath(): string {
  const localDir = path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return path.join(localDir, "mewalletin.db");
  } catch {
    const tmpDir = path.join("/tmp", "mewalletin-data");
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, "mewalletin.db");
  }
}

const globalForDb = globalThis as unknown as {
  __mewalletinClient?: Client;
  __mewalletinInitPromise?: Promise<Client>;
};

function createDbClient(): Client {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    return createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
  }

  const dbPath = resolveLocalDbPath();
  return createClient({
    url: `file:${dbPath}`,
    timeout: 5000,
  });
}

async function initSchema(db: Client) {
  if (!process.env.TURSO_DATABASE_URL?.trim()) {
    try {
      await db.execute("PRAGMA journal_mode = WAL");
    } catch {
      // ignore if unsupported
    }
  }

  await db.executeMultiple(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 0,
      card_number TEXT NOT NULL,
      card_cvv TEXT NOT NULL,
      card_expiry TEXT NOT NULL,
      frozen INTEGER NOT NULL DEFAULT 0,
      theme TEXT NOT NULL DEFAULT 'dark',
      lang TEXT NOT NULL DEFAULT 'id',
      clerk_id TEXT,
      setup_completed INTEGER NOT NULL DEFAULT 1,
      birth_date TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      ref_code TEXT NOT NULL,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      counterparty TEXT NOT NULL,
      amount INTEGER NOT NULL,
      fee INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      is_internal INTEGER NOT NULL DEFAULT 0,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      target_amount INTEGER NOT NULL,
      current_amount INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fx_balances (
      user_id TEXT NOT NULL,
      currency TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, currency),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS staking_positions (
      user_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      principal INTEGER NOT NULL DEFAULT 0,
      apy REAL NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, symbol),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  for (const alterSql of [
    "ALTER TABLE users ADD COLUMN clerk_id TEXT",
    "ALTER TABLE users ADD COLUMN setup_completed INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE users ADD COLUMN birth_date TEXT",
  ]) {
    try {
      await db.execute(alterSql);
    } catch {
      // column already exists
    }
  }

  await db.execute(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id) WHERE clerk_id IS NOT NULL"
  );
}

async function seedDemoData(db: Client) {
  const res = await db.execute("SELECT COUNT(*) as c FROM users");
  const count = Number(res.rows[0]?.c ?? 0);
  if (count > 0) return;

  const now = Date.now();
  const day = 86400_000;
  const demoPass = hashSecret("demo123");
  const demoPin = hashSecret("123456");

  const u1 = "usr_daved_demo";
  const u2 = "usr_siti_demo";
  const u3 = "usr_budi_demo";

  const insertUserSql = `
    INSERT INTO users (id, name, email, phone, password_hash, pin_hash, balance, card_number, card_cvv, card_expiry, frozen, theme, lang, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'dark', 'id', ?)
  `;
  const insertTxSql = `
    INSERT INTO transactions (id, ref_code, user_id, type, title, counterparty, amount, fee, status, is_internal, metadata, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'success', ?, ?, ?)
  `;

  await db.batch(
    [
      { sql: insertUserSql, args: [u1, "Daved Pratama", "demo@mewalletin.id", "081200001111", demoPass, demoPin, 8406620, "4378 4324 0911 5467", "842", "09/29", now - 30 * day] },
      { sql: insertUserSql, args: [u2, "Siti Rahma", "siti@mewalletin.id", "081200002222", demoPass, demoPin, 2500000, "4378 5192 8044 1183", "319", "11/29", now - 25 * day] },
      { sql: insertUserSql, args: [u3, "Budi Santoso", "budi@mewalletin.id", "081200003333", demoPass, demoPin, 1750000, "4378 7730 1205 9042", "507", "05/30", now - 20 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u1, "topup", "Top Up BCA VA", "BCA Virtual Account", 2500000, 0, 0, JSON.stringify({ channel: "BCA Virtual Account" }), now - 5 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u1, "transfer_in", "Terima dari Siti Rahma", "Siti Rahma", 450000, 0, 0, JSON.stringify({ note: "Patungan tugas kelompok" }), now - 3 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u1, "qris_out", "Bayar QRIS Kopi Kenangan", "Kopi Kenangan Sudirman", -28000, 0, 0, JSON.stringify({ merchant: "Kopi Kenangan Sudirman", city: "Jakarta Selatan" }), now - 2 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u1, "bill", "Token PLN 100.000", "PLN Prabayar", -102500, 2500, 0, JSON.stringify({ customerNo: "14123456789", token: "4829 1903 5512 8834 2109" }), now - 1 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u1, "transfer_out", "Kirim ke Budi Santoso", "Budi Santoso", -150000, 0, 0, JSON.stringify({ note: "Bayar makan siang" }), now - 10 * 3600_000] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u2, "topup", "Top Up Mandiri VA", "Mandiri Virtual Account", 3000000, 0, 0, JSON.stringify({ channel: "Mandiri Virtual Account" }), now - 6 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u2, "transfer_out", "Kirim ke Daved Pratama", "Daved Pratama", -450000, 0, 0, JSON.stringify({ note: "Patungan tugas kelompok" }), now - 3 * day] },
      { sql: insertTxSql, args: [generateId("tx"), generateRefCode(), u3, "transfer_in", "Terima dari Daved Pratama", "Daved Pratama", 150000, 0, 0, JSON.stringify({ note: "Bayar makan siang" }), now - 10 * 3600_000] },
      {
        sql: "INSERT INTO savings_goals (id, user_id, name, target_amount, current_amount, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        args: [generateId("sav"), u1, "Dana Darurat", 5000000, 1250000, now - 12 * day],
      },
      {
        sql: "INSERT INTO savings_goals (id, user_id, name, target_amount, current_amount, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        args: [generateId("sav"), u1, "Upgrade Laptop", 8000000, 2400000, now - 7 * day],
      },
      {
        sql: "INSERT INTO fx_balances (user_id, currency, amount) VALUES (?, 'USD', 45.50)",
        args: [u1],
      },
      {
        sql: "INSERT INTO staking_positions (user_id, symbol, principal, apy, updated_at) VALUES (?, 'USDT', 500000, 5.2, ?)",
        args: [u1, now - 10 * day],
      },
    ],
    "write"
  );
}

export async function getDb(): Promise<Client> {
  if (!globalForDb.__mewalletinInitPromise) {
    globalForDb.__mewalletinInitPromise = (async () => {
      const client = globalForDb.__mewalletinClient ?? createDbClient();
      globalForDb.__mewalletinClient = client;
      await initSchema(client);
      await seedDemoData(client);
      return client;
    })().catch((err) => {
      globalForDb.__mewalletinInitPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__mewalletinInitPromise;
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  args: InArgs = [],
  executor?: DbExecutor
): Promise<T | undefined> {
  const exec = executor ?? (await getDb());
  const rs = await exec.execute({ sql, args });
  return rs.rows[0] as unknown as T | undefined;
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  args: InArgs = [],
  executor?: DbExecutor
): Promise<T[]> {
  const exec = executor ?? (await getDb());
  const rs = await exec.execute({ sql, args });
  return rs.rows as unknown as T[];
}

export async function runSql(
  sql: string,
  args: InArgs = [],
  executor?: DbExecutor
): Promise<void> {
  const exec = executor ?? (await getDb());
  await exec.execute({ sql, args });
}
