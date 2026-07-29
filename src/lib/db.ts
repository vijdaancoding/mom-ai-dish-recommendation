import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

type Database = ReturnType<typeof create>;

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and fill it in.",
    );
  }
  return drizzle(neon(url), { schema });
}

let instance: Database | null = null;

/**
 * Lazy so that importing this module never throws. `next build` imports every
 * route module to collect metadata; connecting at import time would make the
 * build fail in any environment without a database URL, which is a confusing
 * way to learn that .env is incomplete.
 */
export const db = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    instance ??= create();
    return Reflect.get(instance, prop, receiver);
  },
});

export { schema };
