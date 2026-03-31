import type { ProductCard } from "../domain/types";
import { prisma } from "../lib/prisma";

const mapSnapshotToCard = (product: any): ProductCard => ({
  id: product.id,
  keyword: product.keyword,
  title: product.title,
  imageUrl: product.imageUrl,
  productUrl: product.productUrl,
  affiliateUrl: product.affiliateUrl,
  convertedAffiliateUrl: product.convertedAffiliateUrl ?? undefined,
  convertedAffiliateLongUrl: product.convertedAffiliateLongUrl ?? undefined,
  convertedAt: product.convertedAt?.toISOString(),
  canonicalUrl: product.canonicalUrl ?? undefined,
  shopName: product.shopName ?? undefined,
  shopId: product.shopId ?? undefined,
  price: product.price ?? undefined,
  originalPrice: product.originalPrice ?? undefined,
  discountPercent: product.discountPercent ?? undefined,
  ratingStar: product.ratingStar ?? undefined,
  sales: product.sales ?? undefined,
  commissionRate: product.commissionRate ?? undefined,
  commissionValue: product.commissionValue ?? undefined,
  currency: product.currency ?? undefined,
  isValid: product.isValid,
  fetchedAt: product.fetchedAt.toISOString(),
});

export class ProductRepository {
  async replaceAll(products: ProductCard[], refreshRunId: string): Promise<void> {
    const productSnapshot = (prisma as any).productSnapshot;

    await prisma.$transaction([
      productSnapshot.deleteMany(),
      ...products.map((product) =>
        productSnapshot.upsert({
          where: { id: product.id },
          create: {
            id: product.id,
            keyword: product.keyword,
            canonicalUrl: product.canonicalUrl,
            title: product.title,
            imageUrl: product.imageUrl,
            productUrl: product.productUrl,
            affiliateUrl: product.affiliateUrl,
            convertedAffiliateUrl: product.convertedAffiliateUrl,
            convertedAffiliateLongUrl: product.convertedAffiliateLongUrl,
            convertedAt: product.convertedAt ? new Date(product.convertedAt) : undefined,
            shopName: product.shopName,
            shopId: product.shopId,
            price: product.price,
            originalPrice: product.originalPrice,
            discountPercent: product.discountPercent,
            ratingStar: product.ratingStar,
            sales: product.sales,
            commissionRate: product.commissionRate,
            commissionValue: product.commissionValue,
            currency: product.currency,
            isValid: product.isValid,
            fetchedAt: new Date(product.fetchedAt),
            refreshRunId,
          },
          update: {
            keyword: product.keyword,
            canonicalUrl: product.canonicalUrl,
            title: product.title,
            imageUrl: product.imageUrl,
            productUrl: product.productUrl,
            affiliateUrl: product.affiliateUrl,
            convertedAffiliateUrl: product.convertedAffiliateUrl,
            convertedAffiliateLongUrl: product.convertedAffiliateLongUrl,
            convertedAt: product.convertedAt ? new Date(product.convertedAt) : null,
            shopName: product.shopName,
            shopId: product.shopId,
            price: product.price,
            originalPrice: product.originalPrice,
            discountPercent: product.discountPercent,
            ratingStar: product.ratingStar,
            sales: product.sales,
            commissionRate: product.commissionRate,
            commissionValue: product.commissionValue,
            currency: product.currency,
            isValid: product.isValid,
            fetchedAt: new Date(product.fetchedAt),
            refreshRunId,
          },
        }),
      ),
    ]);
  }

  async findAll(): Promise<ProductCard[]> {
    const productSnapshot = (prisma as any).productSnapshot;
    const products = await productSnapshot.findMany({
      orderBy: { fetchedAt: "desc" },
    });

    return products.map(mapSnapshotToCard);
  }

  async findById(id: string): Promise<ProductCard | null> {
    const productSnapshot = (prisma as any).productSnapshot;
    const product = await productSnapshot.findUnique({
      where: { id },
    });

    return product ? mapSnapshotToCard(product) : null;
  }

  async saveConvertedLink(
    productId: string,
    convertedAffiliateUrl: string,
    convertedAffiliateLongUrl: string,
  ): Promise<ProductCard> {
    const productSnapshot = (prisma as any).productSnapshot;
    const product = await productSnapshot.update({
      where: { id: productId },
      data: {
        convertedAffiliateUrl,
        convertedAffiliateLongUrl,
        convertedAt: new Date(),
      },
    });

    return mapSnapshotToCard(product);
  }
}
