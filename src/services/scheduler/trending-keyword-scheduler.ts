import {
  getTrendingKeywordSlotForDate,
  type TrendingKeywordSlot,
} from "../../domain/trending-keyword-slots";
import { logger } from "../../lib/logger";
import { TrendingKeywordSnapshotRepository } from "../../repositories/trending-keyword-snapshot-repository";
import { GalleryService } from "../gallery/gallery-service";

const CHECK_INTERVAL_MS = 60 * 1000;

export class TrendingKeywordScheduler {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly galleryService = new GalleryService(),
    private readonly trendingKeywordSnapshotRepository = new TrendingKeywordSnapshotRepository(),
  ) {}

  start(): void {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      void this.captureDueSlot();
    }, CHECK_INTERVAL_MS);

    void this.captureDueSlot();

    logger.info("Trending keyword scheduler started.", {
      intervalMs: CHECK_INTERVAL_MS,
    });
  }

  stop(): void {
    if (!this.timer) {
      return;
    }

    clearInterval(this.timer);
    this.timer = null;
  }

  async captureDueSlot(referenceDate = new Date()): Promise<void> {
    if (this.running) {
      return;
    }

    const slot = getTrendingKeywordSlotForDate(referenceDate);
    const alreadyCaptured = await this.trendingKeywordSnapshotRepository.hasSnapshotForSlot(
      slot,
      referenceDate,
    );

    if (alreadyCaptured) {
      return;
    }

    this.running = true;

    try {
      await this.galleryService.refreshGallery("live", {
        captureSlot: slot,
        referenceDate,
      });

      logger.info("Trending keyword slot captured.", {
        slot,
      });
    } catch (error) {
      logger.error("Failed to capture trending keyword slot.", {
        slot,
        error,
      });
    } finally {
      this.running = false;
    }
  }

  async captureSlot(slot: TrendingKeywordSlot, referenceDate = new Date()): Promise<void> {
    await this.galleryService.refreshGallery("live", {
      captureSlot: slot,
      referenceDate,
    });
  }
}
