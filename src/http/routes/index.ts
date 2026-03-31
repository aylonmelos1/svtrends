import { Router } from "express";

import { galleryRouter } from "./gallery-routes";
import { healthRouter } from "./health-routes";
import { trackingRouter } from "./tracking-routes";

export const rootRouter = Router();

rootRouter.use(healthRouter);
rootRouter.use("/api", galleryRouter);
rootRouter.use(trackingRouter);
