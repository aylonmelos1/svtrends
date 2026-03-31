import type { TrendingKeyword } from "../domain/types";
import type { TrendingKeywordSlot } from "../domain/trending-keyword-slots";
import { startOfLocalDay } from "../domain/trending-keyword-slots";
import { prisma } from "../lib/prisma";

export class TrendingKeywordSnapshotRepository {
  async hasSnapshotForSlot(
    captureSlot: TrendingKeywordSlot,
    referenceDate = new Date(),
  ): Promise<boolean> {
    const capturedDate = startOfLocalDay(referenceDate);
    const trendingKeywordSnapshot = (prisma as any).trendingKeywordSnapshot;

    const count = await trendingKeywordSnapshot.count({
      where: {
        capturedDate,
        captureSlot,
      },
    });

    return count > 0;
  }

  async replaceForSlot(
    keywords: TrendingKeyword[],
    refreshRunId: string,
    captureSlot: TrendingKeywordSlot,
    referenceDate = new Date(),
  ): Promise<void> {
    const capturedDate = startOfLocalDay(referenceDate);
    const trendingKeywordSnapshot = (prisma as any).trendingKeywordSnapshot;

    await prisma.$transaction([
      trendingKeywordSnapshot.deleteMany({
        where: {
          capturedDate,
          captureSlot,
        },
      }),
      ...keywords.map((item, index) =>
        trendingKeywordSnapshot.create({
          data: {
            keyword: item.keyword,
            rank: item.rank ?? index + 1,
            source: item.source ?? "live",
            capturedDate,
            captureSlot,
            refreshRunId,
          },
        }),
      ),
    ]);
  }
}
