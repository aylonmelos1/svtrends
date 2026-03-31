import type { NextFunction, Request, Response } from "express";

import { assertAdminToken } from "../../lib/config/env";

const getAdminTokenFromRequest = (req: Request): string | undefined => {
  const authHeader = req.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim();
  }

  return req.get("x-admin-token") ?? undefined;
};

export const adminAuthMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const expectedToken = assertAdminToken();
  const token = getAdminTokenFromRequest(req);

  if (!token || token !== expectedToken) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }

  next();
};
