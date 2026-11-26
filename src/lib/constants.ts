export const CURRENCIES = [
  { code: "USD", nameId: "Dolar AS", nameEn: "US Dollar", symbol: "$" },
  { code: "EUR", nameId: "Euro", nameEn: "Euro", symbol: "€" },
  { code: "MYR", nameId: "Ringgit Malaysia", nameEn: "Malaysian Ringgit", symbol: "RM" },
  { code: "SGD", nameId: "Dolar Singapura", nameEn: "Singapore Dollar", symbol: "S$" },
  { code: "JPY", nameId: "Yen Jepang", nameEn: "Japanese Yen", symbol: "¥" },
  { code: "AUD", nameId: "Dolar Australia", nameEn: "Australian Dollar", symbol: "A$" },
  { code: "GBP", nameId: "Poundsterling", nameEn: "British Pound", symbol: "£" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export const FALLBACK_RATES: Record<CurrencyCode, number> = {
  USD: 16250,
  EUR: 17580,
  MYR: 3680,
  SGD: 12140,
  JPY: 106.5,
  AUD: 10620,
  GBP: 20750,
};

export const STAKING_POOLS = [
  { symbol: "BTC", name: "Bitcoin", apy: 1.8, color: "#f7931a" },
  { symbol: "ETH", name: "Ethereum", apy: 3.4, color: "#627eea" },
  { symbol: "USDT", name: "Tether", apy: 5.2, color: "#26a17b" },
  { symbol: "BNB", name: "BNB", apy: 4.5, color: "#f3ba2f" },
  { symbol: "SOL", name: "Solana", apy: 6.8, color: "#14f195" },
  { symbol: "ADA", name: "Cardano", apy: 4.0, color: "#0033ad" },
  { symbol: "DOT", name: "Polkadot", apy: 9.5, color: "#e6007a" },
  { symbol: "TON", name: "Toncoin", apy: 4.6, color: "#0098ea" },
] as const;

export const TOPUP_CHANNELS = [
  { id: "bca", name: "BCA Virtual Account", code: "3901", fee: 0, type: "VA Bank" },
  { id: "mandiri", name: "Mandiri Virtual Account", code: "89508", fee: 0, type: "VA Bank" },
  { id: "bni", name: "BNI Virtual Account", code: "8810", fee: 0, type: "VA Bank" },
  { id: "bri", name: "BRI Virtual Account", code: "88810", fee: 0, type: "VA Bank" },
  { id: "alfamart", name: "Alfamart / Alfamidi", code: "ALFA", fee: 2500, type: "Gerai Retail" },
  { id: "indomaret", name: "Indomaret", code: "IDM", fee: 2500, type: "Gerai Retail" },
] as const;

export const WITHDRAW_BANKS = [
  { id: "bca", name: "Bank BCA", fee: 2500 },
  { id: "mandiri", name: "Bank Mandiri", fee: 2500 },
  { id: "bni", name: "Bank BNI", fee: 2500 },
  { id: "bri", name: "Bank BRI", fee: 2500 },
  { id: "seabank", name: "SeaBank", fee: 0 },
  { id: "jago", name: "Bank Jago", fee: 0 },
] as const;

export interface BillOption {
  label: string;
  amount: number;
}

export interface BillProvider {
  id: string;
  name: string;
  options?: BillOption[];
}

export interface BillCategory {
  id: string;
  name: string;
  desc: string;
  fieldLabel: string;
  placeholder: string;
  fee: number;
  inputType: "tel" | "numeric" | "email";
  providers: BillProvider[];
}

const PULSA_OPTIONS: BillOption[] = [
  { label: "Rp 10.000", amount: 11000 },
  { label: "Rp 25.000", amount: 26000 },
  { label: "Rp 50.000", amount: 50500 },
  { label: "Rp 100.000", amount: 100000 },
];

const DATA_OPTIONS: BillOption[] = [
  { label: "Hemat 5 GB / 7 Hari", amount: 25000 },
  { label: "Reguler 15 GB / 30 Hari", amount: 55000 },
  { label: "Max 35 GB / 30 Hari", amount: 95000 },
  { label: "Unlimited 30 Hari", amount: 135000 },
];

export const BILL_CATEGORIES: BillCategory[] = [
  {
    id: "pulsa",
    name: "Pulsa",
    desc: "Isi ulang semua operator seluler",
    fieldLabel: "Nomor HP",
    placeholder: "0812xxxxxxxx",
    fee: 1000,
    inputType: "tel",
    providers: [
      { id: "telkomsel", name: "Telkomsel", options: PULSA_OPTIONS },
      { id: "indosat", name: "Indosat Ooredoo", options: PULSA_OPTIONS },
      { id: "xl", name: "XL Axiata", options: PULSA_OPTIONS },
      { id: "tri", name: "Tri (3)", options: PULSA_OPTIONS },
      { id: "smartfren", name: "Smartfren", options: PULSA_OPTIONS },
    ],
  },
  {
    id: "data",
    name: "Paket Data",
    desc: "Kuota internet harian & bulanan",
    fieldLabel: "Nomor HP",
    placeholder: "0812xxxxxxxx",
    fee: 1000,
    inputType: "tel",
    providers: [
      { id: "telkomsel-data", name: "Telkomsel Data", options: DATA_OPTIONS },
      { id: "indosat-data", name: "Freedom Internet", options: DATA_OPTIONS },
      { id: "xl-data", name: "XL Xtra Combo", options: DATA_OPTIONS },
      { id: "byu-data", name: "by.U Kuota", options: DATA_OPTIONS },
    ],
  },
  {
    id: "listrik",
    name: "Listrik PLN",
    desc: "Token prabayar & tagihan pascabayar",
    fieldLabel: "ID Pelanggan / Nomor Meter",
    placeholder: "14123456789",
    fee: 2500,
    inputType: "numeric",
    providers: [
      {
        id: "pln-token",
        name: "Token PLN",
        options: [
          { label: "Token 20.000", amount: 20000 },
          { label: "Token 50.000", amount: 50000 },
          { label: "Token 100.000", amount: 100000 },
          { label: "Token 200.000", amount: 200000 },
          { label: "Token 500.000", amount: 500000 },
        ],
      },
      { id: "pln-tagihan", name: "Tagihan PLN Pascabayar" },
    ],
  },
  {
    id: "internet",
    name: "Internet & WiFi",
    desc: "Tagihan internet rumah bulanan",
    fieldLabel: "Nomor Pelanggan",
    placeholder: "122345678901",
    fee: 2500,
    inputType: "numeric",
    providers: [
      { id: "indihome", name: "IndiHome" },
      { id: "biznet", name: "Biznet Home" },
      { id: "myrepublic", name: "MyRepublic" },
      { id: "firstmedia", name: "First Media" },
    ],
  },
  {
    id: "streaming",
    name: "Langganan Digital",
    desc: "Streaming video & musik bulanan",
    fieldLabel: "Email Akun",
    placeholder: "nama@email.com",
    fee: 0,
    inputType: "email",
    providers: [
      {
        id: "netflix",
        name: "Netflix",
        options: [
          { label: "Mobile", amount: 54000 },
          { label: "Basic", amount: 65000 },
          { label: "Standard", amount: 120000 },
          { label: "Premium", amount: 186000 },
        ],
      },
      {
        id: "spotify",
        name: "Spotify",
        options: [
          { label: "Individual", amount: 54990 },
          { label: "Duo", amount: 71490 },
          { label: "Family", amount: 86900 },
        ],
      },
      {
        id: "youtube",
        name: "YouTube Premium",
        options: [
          { label: "Individual", amount: 59000 },
          { label: "Family", amount: 99000 },
        ],
      },
      {
        id: "disney",
        name: "Disney+ Hotstar",
        options: [
          { label: "Basic Bulanan", amount: 65000 },
          { label: "Premium Bulanan", amount: 119000 },
        ],
      },
    ],
  },
];

export const DEMO_QR_MERCHANTS = [
  { id: "kopi-kenangan", name: "Kopi Kenangan Sudirman", city: "Jakarta Selatan", defaultAmount: 28000 },
  { id: "kantin-sekolah", name: "Kantin Digital Sekolah", city: "Bandung", defaultAmount: 15000 },
  { id: "indomaret-point", name: "Indomaret Point", city: "Jakarta Pusat", defaultAmount: 42500 },
  { id: "gramedia", name: "Toko Buku Gramedia", city: "Yogyakarta", defaultAmount: 89000 },
] as const;
