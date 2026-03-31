import { prisma } from "../lib/prisma";

export class GalleryRefreshRunRepository {
  async create(source: string): Promise<{ id: string }> {
    return prisma.galleryRefreshRun.create({
      data: {
        status: "started",
        source,
      },
      select: {
        id: true,
      },
    });
  }

  async markCompleted(
    id: string,
    totalKeywords: number,
    totalProducts: number,
  ): Promise<void> {
    await prisma.galleryRefreshRun.update({
      where: { id },
      data: {
        status: "completed",
        totalKeywords,
        totalProducts,
        finishedAt: new Date(),
      },
    });
  }

  async markFailed(id: string, errorMessage: string): Promise<void> {
    await prisma.galleryRefreshRun.update({
      where: { id },
      data: {
        status: "failed",
        errorMessage,
        finishedAt: new Date(),
      },
    });
  }
}
