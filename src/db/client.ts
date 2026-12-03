import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

/**
 * Neon WebSocket Pool: supports interactive multi-statement transactions
 * (payments, marks, audit rows in the same transaction as the change).
 * Node has no global WebSocket constructor for Neon, so `ws` is supplied.
 */
neonConfig.webSocketConstructor = ws;

type Db = ReturnType<typeof create>;

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url, max: 5 });
  return { pool, db: drizzle(pool, { schema }) };
}

const globalForDb = globalThis as unknown as { __sms_db?: Db };
const instance = (globalForDb.__sms_db ??= create());

export const pool = instance.pool;
export const db = instance.db;
export type Database = typeof db;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Either the root db or a transaction: what services and queries accept. */
export type DbOrTx = Database | Tx;
