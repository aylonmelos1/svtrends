import { createHash } from "node:crypto";

import { env } from "../config/env";
import { ConfigError } from "../errors";

const parsePartnerId = (): number => {
  const rawValue = env.shopee.partnerId;

  if (!rawValue) {
    throw new ConfigError(
      "SHOPEE_PARTNER_ID is required when mock mode is off.",
    );
  }

  const parsed = Number(rawValue);

  if (!Number.isFinite(parsed)) {
    throw new ConfigError("SHOPEE_PARTNER_ID must be a valid number.");
  }

  return parsed;
};

export const getShopeeCredentials = (): { partnerId: number; partnerKey: string } => {
  const partnerId = parsePartnerId();
  const partnerKey = env.shopee.partnerKey;

  if (!partnerKey) {
    throw new ConfigError(
      "SHOPEE_PARTNER_KEY is required when mock mode is off.",
    );
  }

  return {
    partnerId,
    partnerKey,
  };
};

export const buildShopeeAuthorizationHeader = (
  partnerId: number,
  partnerKey: string,
  payload: string,
): string => {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha256")
    .update(`${partnerId}${timestamp}${payload}${partnerKey}`)
    .digest("hex");

  return `SHA256 Credential=${partnerId}, Timestamp=${timestamp}, Signature=${signature}`;
};
