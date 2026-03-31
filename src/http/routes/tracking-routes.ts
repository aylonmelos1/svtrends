import { Router } from "express";

import { TrackingService } from "../../services/tracking/tracking-service";

export const trackingRouter = Router();

const trackingService = new TrackingService();

trackingRouter.get("/go/:id", async (req, res, next) => {
  try {
    const keyword =
      typeof req.query.kw === "string"
        ? req.query.kw
        : typeof req.query.keyword === "string"
          ? req.query.keyword
          : undefined;

    await trackingService.registerClickAndRedirect(req, res, req.params.id, keyword);
  } catch (error) {
    next(error);
  }
});
