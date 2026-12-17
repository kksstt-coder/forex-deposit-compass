import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { isTronAddress } from "./tron-signature";
import { completeWalletLogin, createWalletLoginChallenge } from "./wallet-auth.server";

const address = z.string().refine(isTronAddress, "Invalid TRON address.");

// Public by design: these are the sign-in endpoints. Access is granted only for a
// one-time challenge signed by the wallet that owns the address.
export const requestWalletChallenge = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ address }).parse(d))
  .handler(async ({ data }) => createWalletLoginChallenge(data.address));

export const verifyWalletLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ address, nonce: z.string().uuid(), signature: z.string().min(130).max(134) }).parse(d))
  .handler(async ({ data }) => completeWalletLogin(data));
