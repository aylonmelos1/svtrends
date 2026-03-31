import { buildShopeeAuthorizationHeader, getShopeeCredentials } from "../../lib/providers/shopee-auth";
import { env } from "../../lib/config/env";

type GraphqlEnvelope<T> = {
  data?: T;
  errors?: Array<{
    message?: string;
    extensions?: {
      message?: string;
    };
  }>;
};

type GenerateShortLinkResult = {
  generateShortLink?: {
    shortLink?: string;
    longLink?: string;
  };
};

const normalizeSubId = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 24);

const normalizeSubIds = (subIds?: string[]): string[] =>
  (subIds ?? [])
    .map((value) => normalizeSubId(value.trim()))
    .filter(Boolean)
    .slice(0, 5);

const buildGenerateShortLinkPayload = (originUrl: string, subIds: string[]): string =>
  JSON.stringify({
    query: `
      mutation GenerateShortLink($input: ShortLinkInput!) {
        generateShortLink(input: $input) {
          shortLink
          longLink
        }
      }
    `.replace(/\s+/g, " ").trim(),
    variables: {
      input: {
        originUrl,
        ...(subIds.length ? { subIds } : {}),
      },
    },
  });

export class ShopeeLinkService {
  async convertProductUrl(originUrl: string, subIds?: string[]): Promise<{
    shortLink: string;
    longLink: string;
  }> {
    try {
      return await this.convertWithPayload(originUrl, subIds);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (normalizeSubIds(subIds).length > 0 && /invalid sub id/i.test(message)) {
        return this.convertWithPayload(originUrl, []);
      }

      throw error;
    }
  }

  private async convertWithPayload(originUrl: string, subIds?: string[]): Promise<{
    shortLink: string;
    longLink: string;
  }> {
    const normalizedUrl = originUrl.trim();
    const { partnerId, partnerKey } = getShopeeCredentials();
    const payload = buildGenerateShortLinkPayload(normalizedUrl, normalizeSubIds(subIds));

    const response = await fetch(env.shopee.apiBaseUrl, {
      method: "POST",
      headers: {
        Authorization: buildShopeeAuthorizationHeader(partnerId, partnerKey, payload),
        "Content-Type": "application/json",
      },
      body: payload,
    });

    const envelope = (await response.json()) as GraphqlEnvelope<GenerateShortLinkResult>;

    if (!response.ok) {
      throw new Error("Shopee did not respond correctly to short link conversion.");
    }

    if (envelope.errors?.length) {
      const firstError = envelope.errors[0];
      throw new Error(
        firstError.extensions?.message ??
          firstError.message ??
          "Shopee returned a GraphQL error during link conversion.",
      );
    }

    const result = envelope.data?.generateShortLink;

    if (!result?.shortLink || !result?.longLink) {
      throw new Error("Shopee did not return a converted link.");
    }

    return {
      shortLink: result.shortLink,
      longLink: result.longLink,
    };
  }
}
