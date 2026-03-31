import { Logger } from "tslog";

export const logger = new Logger({
  name: "svtrends-backend",
  maskValuesOfKeys: [
    "authorization",
    "cookie",
    "client_secret",
    "svdownClientSecret",
    "shopeeSecret",
  ],
});
