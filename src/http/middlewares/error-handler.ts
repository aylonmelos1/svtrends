import type { NextFunction, Request, Response } from "express";

import { AppError } from "../../lib/errors";
import { logger } from "../../lib/logger";

export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const appError =
    error instanceof AppError
      ? error
      : new AppError("Unexpected internal server error.", 500, false);

  logger.error("Request failed.", { error });

  res.status(appError.statusCode).json({
    error: appError.expose ? appError.message : "Internal server error",
  });
};
