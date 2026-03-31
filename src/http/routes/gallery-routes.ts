import { Router } from "express";

import { normalizeTrendingKeywordSlot } from "../../domain/trending-keyword-slots";
import { parseGalleryFilters } from "../utils/gallery-query";
import { GalleryService } from "../../services/gallery/gallery-service";
import { adminAuthMiddleware } from "../middlewares/admin-auth";
import { ProductLinkConversionService } from "../../services/tracking/product-link-conversion-service";

export const galleryRouter = Router();

const galleryService = new GalleryService();
const productLinkConversionService = new ProductLinkConversionService();

galleryRouter.get("/gallery", async (req, res, next) => {
  try {
    const gallery = await galleryService.getGallery(
      parseGalleryFilters(req.query as Record<string, unknown>),
    );

    res.json(gallery);
  } catch (error) {
    next(error);
  }
});

galleryRouter.get("/search/products", async (req, res, next) => {
  try {
    const keyword =
      typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";

    if (!keyword) {
      res.status(400).json({
        error: "keyword query param is required.",
      });
      return;
    }

    const result = await galleryService.searchShopeeKeyword(
      keyword,
      parseGalleryFilters(req.query as Record<string, unknown>),
    );

    res.json(result);
  } catch (error) {
    next(error);
  }
});

galleryRouter.post("/admin/gallery/refresh", adminAuthMiddleware, async (req, res, next) => {
  try {
    const slot =
      typeof req.query.slot === "string"
        ? normalizeTrendingKeywordSlot(req.query.slot)
        : undefined;

    if (typeof req.query.slot === "string" && !slot) {
      res.status(400).json({
        error: "Invalid slot. Use one of: 00h, 08h, 12h, 16h, 20h.",
      });
      return;
    }

    const gallery = await galleryService.refreshGallery("live", {
      captureSlot: slot,
    });
    res.status(202).json(gallery);
  } catch (error) {
    next(error);
  }
});

galleryRouter.post("/products/:id/convert-link", async (req, res, next) => {
  try {
    const result = await productLinkConversionService.ensureConvertedLink(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});
