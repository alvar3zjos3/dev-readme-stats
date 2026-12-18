// @ts-check
import * as dotenv from "dotenv";

if (!process.env.GITHUB_ACTIONS && process.env.NODE_ENV !== "test") {
  dotenv.config({ quiet: true });
}

const whitelist = process.env.WHITELIST
  ? process.env.WHITELIST.split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  : undefined;

const gistWhitelist = process.env.GIST_WHITELIST
  ? process.env.GIST_WHITELIST.split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  : undefined;

const excludeRepositories = process.env.EXCLUDE_REPO
  ? process.env.EXCLUDE_REPO.split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  : [];

export { whitelist, gistWhitelist, excludeRepositories };
