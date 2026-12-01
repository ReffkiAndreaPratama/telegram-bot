import "dotenv/config";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Environment variable ${name} tidak ditemukan. Isi file .env`);
  return value;
}

export const config = {
  botToken: requireEnv("BOT_TOKEN"),
  adminIds: (process.env.ADMIN_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number),
  remindersFile: process.env.REMINDERS_FILE ?? "./data/reminders.json",
  tz: process.env.TZ ?? "Asia/Jakarta",
};
