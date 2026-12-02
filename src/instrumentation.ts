/**
 * Runs once when the server starts. In production, when BACKUP_DIR is set,
 * backs up the database shortly after start-up and then every 24 hours.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" || !process.env.BACKUP_DIR) return;

  const { runDatabaseBackup } = await import("./lib/backup");

  const backup = async () => {
    try {
      const file = await runDatabaseBackup();
      if (file) console.log(`[backup] Database saved to ${file}`);
    } catch (err) {
      console.error("[backup] Database backup failed:", err);
    }
  };

  setTimeout(backup, 60 * 1000);
  setInterval(backup, 24 * 60 * 60 * 1000);
}
