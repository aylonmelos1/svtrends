import cookieParser from "cookie-parser";
import express from "express";

import { errorHandler } from "../http/middlewares/error-handler";
import { rootRouter } from "../http/routes";

export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());
  app.use(cookieParser());
  app.use(rootRouter);
  app.use(errorHandler);

  return app;
};
