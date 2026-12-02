import fs from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";

/**
 * Makes a consistent copy of the SQLite database with VACUUM INTO (safe while the site is running)
 * and keeps only the newest BACKUP_KEEP copies (default 14).
 * Does nothing unless BACKUP_DIR is set.
 */
export async function runDatabaseBackup(): Promise<string | null> {
  const dir = process.env.BACKUP_DIR;
  if (!dir) return null;

  await fs.mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const target = path.join(dir, `medora-${stamp}.db`);
  await prisma.$executeRawUnsafe(`VACUUM INTO '${target.replace(/'/g, "''")}'`);

  const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 14);
  const files = (await fs.readdir(dir))
    .filter((f) => /^medora-.*\.db$/.test(f))
    .sort()
    .reverse();
  for (const old of files.slice(keep)) {
    await fs.unlink(path.join(dir, old)).catch(() => {});
  }

  return target;
}
