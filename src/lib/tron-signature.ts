import { secp256k1 } from "@noble/curves/secp256k1.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const encoder = new TextEncoder();

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

function base58Encode(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let out = "";
  while (value > 0n) { out = ALPHABET.charAt(Number(value % 58n)) + out; value /= 58n; }
  for (const byte of bytes) { if (byte !== 0) break; out = "1" + out; }
  return out;
}

function base58Decode(text: string): Uint8Array | null {
  let value = 0n;
  for (const char of text) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) return null;
    value = value * 58n + BigInt(index);
  }
  const bytes: number[] = [];
  while (value > 0n) { bytes.unshift(Number(value % 256n)); value /= 256n; }
  for (const char of text) { if (char !== "1") break; bytes.unshift(0); }
  return Uint8Array.from(bytes);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array | null {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** The 21 address bytes (0x41 + 20) of a base58 TRON address, or null when it is not one. */
function tronAddressBytes(address: string): Uint8Array | null {
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) return null;
  const decoded = base58Decode(address);
  if (!decoded || decoded.length !== 25 || decoded[0] !== 0x41) return null;
  const payload = decoded.slice(0, 21);
  const checksum = sha256(sha256(payload)).slice(0, 4);
  return toHex(checksum) === toHex(decoded.slice(21)) ? payload : null;
}

export function isTronAddress(address: string): boolean {
  return tronAddressBytes(address) !== null;
}

/** Lowercase hex form (41…) of a TRON address; used as a stable account key. */
export function tronAddressHex(address: string): string | null {
  const bytes = tronAddressBytes(address);
  return bytes ? toHex(bytes) : null;
}

export function tronAddressFromPublicKey(uncompressed: Uint8Array): string {
  const payload = concat(Uint8Array.of(0x41), keccak_256(uncompressed.slice(1)).slice(-20));
  return base58Encode(concat(payload, sha256(sha256(payload)).slice(0, 4)));
}

/** Digest wallets sign for signMessageV2 (text) and for the older trx.sign(hex) call. */
export function tronMessageHashes(message: string): { v2: Uint8Array; legacy: Uint8Array } {
  const body = encoder.encode(message);
  return {
    v2: keccak_256(concat(encoder.encode(`\x19TRON Signed Message:\n${body.length}`), body)),
    legacy: keccak_256(concat(encoder.encode("\x19TRON Signed Message:\n32"), body)),
  };
}

function recoverAddress(hash: Uint8Array, signature: Uint8Array): string | null {
  const v = signature[64] ?? 255;
  const recovery = v >= 27 ? v - 27 : v;
  if (recovery !== 0 && recovery !== 1) return null;
  try {
    const compressed = secp256k1.recoverPublicKey(concat(Uint8Array.of(recovery), signature.slice(0, 64)), hash, { prehash: false });
    return tronAddressFromPublicKey(secp256k1.Point.fromBytes(compressed).toBytes(false));
  } catch {
    return null;
  }
}

/** True only when `signature` over `message` was produced by the key that owns `address`. */
export function verifyTronSignature(message: string, signature: string, address: string): boolean {
  if (!isTronAddress(address)) return false;
  const bytes = fromHex(signature);
  if (!bytes || bytes.length !== 65) return false;
  const hashes = tronMessageHashes(message);
  return recoverAddress(hashes.v2, bytes) === address || recoverAddress(hashes.legacy, bytes) === address;
}

export function buildWalletLoginMessage(address: string, nonce: string, issuedAt: string): string {
  return [
    "VW Markets wants you to sign in with your TRON wallet.",
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    `Issued: ${issuedAt}`,
    "Signing is free and does not send a transaction.",
  ].join("\n");
}
