// Manual backup: `npm run backup`
// Copies the database into BACKUP_DIR (default: ./backups) using SQLite's safe VACUUM INTO.
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const key = t.slice(0, t.indexOf("=")).trim();
    let val = t.slice(t.indexOf("=") + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[key]) process.env[key] = val;
  }
}

const dir = path.resolve(process.env.BACKUP_DIR || "backups");
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const target = path.join(dir, `medora-${stamp}.db`);

const prisma = new PrismaClient();
try {
  await prisma.$executeRawUnsafe(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  console.log(`Backup saved: ${target}`);
} catch (err) {
  console.error("Backup failed:", err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
