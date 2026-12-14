import { describe, expect, it } from "vitest";
import { validateDeposit, methodsFor } from "@/lib/deposit-methods";
const base = { amountUsd: 100, amountPaid: 100, payerName: "Aung", payerAccount: "acc", reference: "tx1" };
describe("deposit methods", () => {
  it("USD only allows crypto", () => {
    expect(validateDeposit({ ...base, currency: "USD", method: "USDT-TRC20" })).toBeNull();
    expect(validateDeposit({ ...base, currency: "USD", method: "KBZPay" })).not.toBeNull();
  });
  it("MMK only allows Myanmar banks", () => {
    expect(validateDeposit({ ...base, currency: "MMK", method: "KBZPay" })).toBeNull();
    expect(validateDeposit({ ...base, currency: "MMK", method: "BTC" })).not.toBeNull();
    expect(methodsFor("MMK")).toContain("Wave Money");
  });
  it("rejects zero amount", () => {
    expect(validateDeposit({ ...base, currency: "USD", method: "BTC", amountUsd: 0 })).not.toBeNull();
  });
});
