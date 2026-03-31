import crypto from "node:crypto";

import type { Request, Response } from "express";

import { env } from "../../lib/config/env";
import { NotFoundError } from "../../lib/errors";
import { ClickEventRepository } from "../../repositories/click-event-repository";
import { ProductRepository } from "../../repositories/product-repository";

const sha256 = (value: string): string =>
  crypto.createHash("sha256").update(value).digest("hex");

const randomId = (): string => crypto.randomUUID();

export class TrackingService {
  constructor(
    private readonly clickEventRepository = new ClickEventRepository(),
    private readonly productRepository = new ProductRepository(),
  ) {}

  async registerClickAndRedirect(
    req: Request,
    res: Response,
    productId: string,
    keyword?: string,
  ): Promise<void> {
    const product = await this.productRepository.findById(productId);

    if (!product) {
      throw new NotFoundError(`Product ${productId} was not found.`);
    }

    const clickId = randomId();
    const sessionId = req.cookies?.[env.trackingCookieName] ?? clickId;
    const ipAddress = req.ip || req.socket.remoteAddress || "";

    await this.clickEventRepository.create({
      id: clickId,
      productId: product.id,
      keyword: keyword ?? product.keyword,
      referer: req.get("referer") ?? undefined,
      userAgent: req.get("user-agent") ?? undefined,
      ipHash: ipAddress ? sha256(ipAddress) : undefined,
      sessionId,
      targetUrl: product.convertedAffiliateUrl ?? product.affiliateUrl,
    });

    res.cookie(env.trackingCookieName, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.nodeEnv === "production",
      path: "/",
      maxAge: env.trackingCookieMaxAgeSeconds * 1000,
    });

    res.redirect(302, product.convertedAffiliateUrl ?? product.affiliateUrl);
  }
}
