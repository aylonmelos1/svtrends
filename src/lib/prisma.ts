import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";

import { env } from "./config/env";

declare global {
  // eslint-disable-next-line no-var
  var __svtrendsPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__svtrendsPrisma__ ??
  new PrismaClient({
    adapter: new PrismaBetterSqlite3({
      url: env.databaseUrl,
    }),
  });

if (process.env.NODE_ENV !== "production") {
  global.__svtrendsPrisma__ = prisma;
}
