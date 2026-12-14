export const CRYPTO_METHODS = ["USDT-TRC20", "USDT-ERC20", "USDT-BEP20", "BTC", "ETH"] as const;
export const MMK_BANKS = ["KBZPay", "KBZ Bank", "AYA Pay", "AYA Bank", "CB Pay", "CB Bank", "Wave Money", "A Bank", "Yoma Bank", "UAB Pay"] as const;
export type DepositCurrency = "USD" | "MMK";

export function methodsFor(currency: DepositCurrency): readonly string[] {
  return currency === "USD" ? CRYPTO_METHODS : MMK_BANKS;
}

export type DepositInput = { currency: DepositCurrency; method: string; amountUsd: number; amountPaid: number; payerName: string; payerAccount: string; reference: string };

export function validateDeposit(input: DepositInput): string | null {
  if (input.currency !== "USD" && input.currency !== "MMK") return "Choose a payment currency.";
  if (!methodsFor(input.currency).includes(input.method)) return input.currency === "USD" ? "Choose a crypto network." : "Choose a bank or wallet.";
  if (!(input.amountUsd > 0)) return "Enter a deposit amount.";
  if (!(input.amountPaid > 0)) return "Enter the amount you paid.";
  if (!input.payerName.trim() || input.payerName.length > 100) return "Enter the sender name.";
  if (!input.payerAccount.trim() || input.payerAccount.length > 200) return input.currency === "USD" ? "Enter your sending wallet address." : "Enter your account or phone number.";
  if (!input.reference.trim() || input.reference.length > 200) return input.currency === "USD" ? "Enter the transaction hash (TXID)." : "Enter the transaction ID.";
  return null;
}
