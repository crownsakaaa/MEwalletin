export interface WalletUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  balance: number;
  cardNumber: string;
  securityCode: string;
  cardExpiry: string;
  frozen: boolean;
  theme: string;
  lang: string;
  birthDate?: string | null;
}

export interface TransactionItem {
  id: string;
  ref_code: string;
  type:
    | "topup"
    | "withdraw"
    | "transfer_in"
    | "transfer_out"
    | "qris_in"
    | "qris_out"
    | "bill"
    | "savings_in"
    | "savings_out"
    | "stake_in"
    | "stake_out"
    | "fx_buy"
    | "fx_sell";
  title: string;
  counterparty: string;
  amount: number;
  fee: number;
  status: string;
  is_internal: number;
  metadata: Record<string, unknown>;
  created_at: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  created_at: number;
}

export interface StakingPoolItem {
  symbol: string;
  name: string;
  apy: number;
  color: string;
  principal: number;
  accrued: number;
  total: number;
}

export interface ContactItem {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface WalletData {
  user: WalletUser;
  transactions: TransactionItem[];
  savings: SavingsGoal[];
  fx: Record<string, number>;
  staking: StakingPoolItem[];
  contacts: ContactItem[];
}
