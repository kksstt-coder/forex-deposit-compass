import { secp256k1 } from "@noble/curves/secp256k1.js";
import { describe, expect, it } from "vitest";

import { buildWalletLoginMessage, isTronAddress, tronAddressFromPublicKey, tronMessageHashes, verifyTronSignature } from "@/lib/tron-signature";

const key = Uint8Array.from({ length: 32 }, (_, i) => (i === 31 ? 1 : 0));
const address = tronAddressFromPublicKey(secp256k1.getPublicKey(key, false));
const message = buildWalletLoginMessage(address, "3f0c1a52-6f0e-4a55-9a0b-0d5b0f0f8a11", "2026-12-17T07:50:00.000Z");

function sign(hash: Uint8Array, signer = key): string {
  const sig = secp256k1.sign(hash, signer, { prehash: false, format: "recovered" });
  const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex(sig.slice(1))}${((sig[0] ?? 0) + 27).toString(16)}`;
}

describe("TRON wallet sign-in", () => {
  it("derives the known TRON address for a known key", () => {
    expect(address).toBe("TMVQGm1qAQYVdetCeGRRkTWYYrLXuHK2HC");
    expect(isTronAddress(address)).toBe(true);
    expect(isTronAddress("TMVQGm1qAQYVdetCeGRRkTWYYrLXuHK2HD")).toBe(false);
  });

  it("accepts a signature from the wallet that owns the address", () => {
    expect(verifyTronSignature(message, sign(tronMessageHashes(message).v2), address)).toBe(true);
    expect(verifyTronSignature(message, sign(tronMessageHashes(message).legacy), address)).toBe(true);
  });

  it("rejects a signature from another wallet", () => {
    const other = Uint8Array.from({ length: 32 }, (_, i) => (i === 31 ? 2 : 0));
    expect(verifyTronSignature(message, sign(tronMessageHashes(message).v2, other), address)).toBe(false);
  });

  it("rejects a signature for a different sign-in message", () => {
    const signature = sign(tronMessageHashes(message).v2);
    expect(verifyTronSignature(message.replace("3f0c", "4f0c"), signature, address)).toBe(false);
    expect(verifyTronSignature(message, "0x1234", address)).toBe(false);
  });
});
