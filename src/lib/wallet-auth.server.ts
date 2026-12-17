import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildWalletLoginMessage, tronAddressHex, verifyTronSignature } from "./tron-signature";

const CHALLENGE_MINUTES = 5;

export async function createWalletLoginChallenge(address: string) {
  const now = new Date();
  await supabaseAdmin.from("wallet_login_challenges").delete().lt("expires_at", now.toISOString());
  const nonce = crypto.randomUUID();
  const message = buildWalletLoginMessage(address, nonce, now.toISOString());
  const { error } = await supabaseAdmin.from("wallet_login_challenges").insert({
    nonce, address, message, expires_at: new Date(now.getTime() + CHALLENGE_MINUTES * 60_000).toISOString(),
  });
  if (error) {
    console.error("wallet challenge insert failed", error.message);
    throw new Error("Unable to start wallet sign-in. Please try again.");
  }
  return { nonce, message };
}

/** Verifies the signed challenge and returns a one-time token the browser exchanges for a session. */
export async function completeWalletLogin(input: { nonce: string; address: string; signature: string }) {
  // Deleting first makes every challenge single-use, even when the signature turns out wrong.
  const { data: challenge, error: challengeError } = await supabaseAdmin
    .from("wallet_login_challenges").delete()
    .eq("nonce", input.nonce).eq("address", input.address).gt("expires_at", new Date().toISOString())
    .select("message").maybeSingle();
  if (challengeError) console.error("wallet challenge lookup failed", challengeError.message);
  if (!challenge) return { ok: false as const, error: "This sign-in request expired. Please connect again." };
  if (!verifyTronSignature(challenge.message, input.signature, input.address)) {
    return { ok: false as const, error: "The wallet signature could not be verified. Please try again." };
  }

  const email = `tron-${tronAddressHex(input.address)}@wallet.vwmarkets.app`;
  const { data: existing } = await supabaseAdmin.from("profiles").select("id").eq("wallet_address", input.address).maybeSingle();
  if (!existing) {
    const { error: createError } = await supabaseAdmin.auth.admin.createUser({
      email, email_confirm: true, app_metadata: { wallet_address: input.address, provider: "tron" },
    });
    // A parallel connect from the same wallet may have created the account already.
    if (createError && !/already|registered|exists/i.test(createError.message)) {
      console.error("wallet account creation failed", createError.message);
      return { ok: false as const, error: "Unable to create your account. Please try again." };
    }
  }
  const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("wallet session link failed", linkError?.message);
    return { ok: false as const, error: "Unable to sign you in. Please try again." };
  }
  return { ok: true as const, tokenHash, created: !existing };
}
