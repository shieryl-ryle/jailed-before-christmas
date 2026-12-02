import { PGlite } from "@electric-sql/pglite";
import path from "node:path";
const db = new PGlite(path.join(process.cwd(), ".data", "pglite"));
const r = await db.query("select id from cases where is_demo=true limit 1");
console.log(r.rows);
