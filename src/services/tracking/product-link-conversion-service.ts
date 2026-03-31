import { NotFoundError } from "../../lib/errors";
import { ProductRepository } from "../../repositories/product-repository";
import { ShopeeLinkService } from "../shopee/shopee-link-service";

const slugify = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);

export class ProductLinkConversionService {
  constructor(
    private readonly productRepository = new ProductRepository(),
    private readonly shopeeLinkService = new ShopeeLinkService(),
  ) {}

  async ensureConvertedLink(productId: string): Promise<{
    productId: string;
    convertedAffiliateUrl: string;
    convertedAffiliateLongUrl?: string;
    convertedAt?: string;
    cached: boolean;
  }> {
    const product = await this.productRepository.findById(productId);

    if (!product) {
      throw new NotFoundError(`Product ${productId} was not found.`);
    }

    if (product.convertedAffiliateUrl) {
      return {
        productId: product.id,
        convertedAffiliateUrl: product.convertedAffiliateUrl,
        convertedAffiliateLongUrl: product.convertedAffiliateLongUrl,
        convertedAt: product.convertedAt,
        cached: true,
      };
    }

    const subIds = [
      "gallery",
      slugify(product.keyword),
      product.id,
      new Date().toISOString().slice(0, 10),
    ];

    const converted = await this.shopeeLinkService.convertProductUrl(
      product.productUrl,
      subIds,
    );

    const updated = await this.productRepository.saveConvertedLink(
      product.id,
      converted.shortLink,
      converted.longLink,
    );

    return {
      productId: updated.id,
      convertedAffiliateUrl: updated.convertedAffiliateUrl ?? converted.shortLink,
      convertedAffiliateLongUrl:
        updated.convertedAffiliateLongUrl ?? converted.longLink,
      convertedAt: updated.convertedAt,
      cached: false,
    };
  }
}
