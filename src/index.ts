import { createApp } from "./app/create-app";
import { env } from "./lib/config/env";
import { logger } from "./lib/logger";
import { TrendingKeywordScheduler } from "./services/scheduler/trending-keyword-scheduler";

const app = createApp();
const trendingKeywordScheduler = new TrendingKeywordScheduler();

app.listen(env.port, () => {
  logger.info(`SVTrends backend listening on port ${env.port}.`);
  trendingKeywordScheduler.start();
});
