import { config } from "dotenv";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

config({ path: ".env.local" });
neonConfig.webSocketConstructor = ws;

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url });
  try {
    const q = async (text: string) => (await pool.query(text)).rows;

    const tables = await q(
      `select count(*)::int as n from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE'
         and table_name <> '__drizzle_migrations'`,
    );
    const ext = await q(
      `select extname from pg_extension where extname in ('citext','pg_trgm','btree_gist') order by 1`,
    );
    const trg = await q(
      `select tgname from pg_trigger where tgname like 'activity_logs_%' and not tgisinternal order by 1`,
    );
    const con = await q(
      `select conname from pg_constraint where conname in ('grades_no_overlap','student_enrollments_section_fk') order by 1`,
    );
    const seq = await q(
      `select next_sequence_value('verify:test') as a, next_sequence_value('verify:test') as b`,
    );
    await pool.query(`delete from number_sequences where key = 'verify:test'`);

    console.log("tables:", tables[0].n);
    console.log("extensions:", ext.map((r) => r.extname).join(", "));
    console.log("audit triggers:", trg.map((r) => r.tgname).join(", "));
    console.log("constraints:", con.map((r) => r.conname).join(", "));
    console.log("sequence function:", seq[0]);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
