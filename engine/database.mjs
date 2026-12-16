import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { vector } from "@electric-sql/pglite-pgvector";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { btree_gin } from "@electric-sql/pglite/contrib/btree_gin";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
const db = await PGlite.create("local/pact-memory", {
  extensions: { vector, pg_trgm, btree_gin, pgcrypto },
});
await db.exec(
  "CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS btree_gin;",
);
const server = new PGLiteSocketServer({
  db,
  port: 8753,
  host: "127.0.0.1",
  maxConnections: 12,
});
await server.start();
console.log("Local PACT memory database ready");
let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"])
  process.on(sig, async () => {
    if (stopping) return;
    stopping = true;
    await server.stop();
    await db.close();
    process.exit(0);
  });
