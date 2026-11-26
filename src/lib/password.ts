const COMMON_BASE_WORDS = new Set([
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "01234567",
  "0123456789",
  "98765432",
  "987654321",
  "87654321",
  "654321",
  "123123",
  "12341234",
  "111111",
  "11111111",
  "000000",
  "00000000",
  "password",
  "passw0rd",
  "password1",
  "password123",
  "password1234",
  "qwerty",
  "qwerty123",
  "qwertyui",
  "qwertyuiop",
  "asdfgh",
  "asdfghjk",
  "asdfghjkl",
  "zxcvbn",
  "zxcvbnm",
  "abc123",
  "abcd1234",
  "admin",
  "admin123",
  "admin1234",
  "administrator",
  "letmein",
  "welcome",
  "iloveyou",
  "monkey",
  "dragon",
  "football",
  "baseball",
  "princess",
  "sunshine",
  "shadow",
  "superman",
  "batman",
  "master",
  "trustno1",
  "demo123",
  "demo1234",
  "mewallet",
  "mewalletin",
  "rahasia",
  "rahasia123",
  "sandi",
  "sandi123",
  "katasandi",
  "bismillah",
  "alhamdulillah",
  "indonesia",
  "merdeka",
  "sayang",
  "sayang123",
  "cinta123",
  "jakarta",
  "bandung",
  "surabaya",
  "akun123",
  "akun1234",
  "dompet123",
  "test123",
  "test1234",
  "testing",
  "user123",
  "user1234",
  "root1234",
  "login123",
]);

const SEQUENCES = [
  "01234567890",
  "09876543210",
  "abcdefghijklmnopqrstuvwxyz",
  "zyxwvutsrqponmlkjihgfedcba",
  "qwertyuiopasdfghjklzxcvbnm",
];

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 32;

export type StrengthTone = "idle" | "danger" | "warn" | "good" | "lime";

export interface PasswordEvaluation {
  score: 0 | 1 | 2 | 3 | 4;
  percent: number;
  label: string;
  tone: StrengthTone;
  isCommon: boolean;
  isValid: boolean;
  message: string;
}

function normalizeLeet(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/4/g, "a")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/3/g, "e")
    .replace(/\$/g, "s")
    .replace(/5/g, "s")
    .replace(/7/g, "t");
}

export function isCommonPassword(password: string): boolean {
  const lower = password.trim().toLowerCase();
  if (!lower) return false;

  if (COMMON_BASE_WORDS.has(lower)) return true;

  // Check stripped trailing digits/punctuation (e.g. "password123!", "qwerty2026")
  const stripped = lower.replace(/[0-9!@#$%^&*._-]+$/g, "");
  if (stripped.length >= 4 && COMMON_BASE_WORDS.has(stripped)) return true;

  const leet = normalizeLeet(lower).replace(/[!@#$%^&*._-]+$/g, "");
  if (COMMON_BASE_WORDS.has(leet)) return true;

  // All identical characters or <= 2 unique characters across >= 5 chars
  if (new Set(lower).size <= 2 && lower.length >= 5) return true;

  // Sequential keyboard/numeric/alphabet strings
  if (lower.length >= 6) {
    for (const seq of SEQUENCES) {
      if (seq.includes(lower)) return true;
    }
  }

  // Repeated chunk like "abcabc" or "123123123"
  if (/^(.{1,4})\1+$/.test(lower)) return true;

  return false;
}

export function evaluatePassword(password: string): PasswordEvaluation {
  if (!password) {
    return {
      score: 0,
      percent: 0,
      label: "",
      tone: "idle",
      isCommon: false,
      isValid: false,
      message: "Minimal 8 karakter dengan kombinasi huruf dan angka atau simbol.",
    };
  }

  const common = isCommonPassword(password);
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (common) {
    return {
      score: 1,
      percent: 25,
      label: "Terlalu umum",
      tone: "danger",
      isCommon: true,
      isValid: false,
      message: "Kata sandi ini terlalu umum dan mudah ditebak.",
    };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      score: 1,
      percent: 100,
      label: "Terlalu panjang",
      tone: "danger",
      isCommon: false,
      isValid: false,
      message: `Maksimal ${MAX_PASSWORD_LENGTH} karakter.`,
    };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      score: 1,
      percent: Math.min(38, Math.round((password.length / MIN_PASSWORD_LENGTH) * 40)),
      label: "Terlalu pendek",
      tone: "danger",
      isCommon: false,
      isValid: false,
      message: `Tambahkan ${MIN_PASSWORD_LENGTH - password.length} karakter lagi (minimal ${MIN_PASSWORD_LENGTH} karakter).`,
    };
  }

  if (classes < 2) {
    return {
      score: 2,
      percent: 52,
      label: "Sedang",
      tone: "warn",
      isCommon: false,
      isValid: false,
      message: "Tambahkan angka, huruf kapital, atau simbol agar tidak mudah ditebak.",
    };
  }

  if (password.length >= 12 && classes >= 3) {
    return {
      score: 4,
      percent: 100,
      label: "Sangat kuat",
      tone: "lime",
      isCommon: false,
      isValid: true,
      message: "Kombinasi sangat aman dan sulit ditebak.",
    };
  }

  if (password.length >= 10 && classes >= 3) {
    return {
      score: 3,
      percent: 82,
      label: "Kuat",
      tone: "good",
      isCommon: false,
      isValid: true,
      message: "Kata sandi kuat dan aman digunakan.",
    };
  }

  return {
    score: 2,
    percent: 64,
    label: "Cukup kuat",
    tone: "good",
    isCommon: false,
    isValid: true,
    message: "Sudah memenuhi syarat. Tambah simbol atau huruf kapital agar lebih kuat.",
  };
}
