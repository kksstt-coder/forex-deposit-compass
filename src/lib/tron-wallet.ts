// Browser-side access to the TRON wallet a DApp browser (imToken, TronLink) injects.
type TronWebLike = {
  defaultAddress?: { base58?: string | false };
  trx?: {
    signMessageV2?: (message: string) => Promise<string>;
    sign?: (hex: string) => Promise<string>;
  };
};
type TronProvider = { request?: (args: { method: string }) => Promise<unknown>; tronWeb?: TronWebLike };
type WalletWindow = Window & { tronWeb?: TronWebLike; tronLink?: TronProvider; tron?: TronProvider };

export class WalletUnavailableError extends Error {}

function injected(): TronWebLike | undefined {
  const w = window as WalletWindow;
  return w.tronWeb ?? w.tronLink?.tronWeb ?? w.tron?.tronWeb;
}

export function hasTronWallet(): boolean {
  const w = window as WalletWindow;
  return Boolean(w.tronWeb || w.tronLink || w.tron);
}

/** Asks the wallet for its address; waits briefly because wallets inject after page load. */
export async function connectTronWallet(): Promise<string> {
  const w = window as WalletWindow;
  if (!hasTronWallet()) throw new WalletUnavailableError("No TRON wallet found.");
  const provider = w.tronLink ?? w.tron;
  if (provider?.request) {
    try { await provider.request({ method: "tron_requestAccounts" }); } catch { /* imToken exposes the address without a request */ }
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    const address = injected()?.defaultAddress?.base58;
    if (address) return address;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error("Unlock your wallet and select a TRON account, then try again.");
}

export async function signWalletMessage(message: string): Promise<string> {
  const trx = injected()?.trx;
  if (trx?.signMessageV2) return trx.signMessageV2(message);
  if (trx?.sign) {
    const hex = Array.from(new TextEncoder().encode(message), b => b.toString(16).padStart(2, "0")).join("");
    return trx.sign(hex);
  }
  throw new WalletUnavailableError("This wallet cannot sign messages.");
}

export function imTokenLink(url: string): string {
  return `imtokenv2://navigate/DappView?url=${encodeURIComponent(url)}`;
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}
