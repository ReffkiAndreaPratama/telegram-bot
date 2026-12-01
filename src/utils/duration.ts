/**
 * Parser durasi: 30s, 10m, 2h, 1d, 1h30m, dll.
 */
export function parseDuration(input: string): number {
  const pattern = /(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/;
  const match = input.trim().toLowerCase().match(pattern);
  if (!match || match[0] === "") throw new Error("Format durasi tidak valid. Contoh: `30s`, `10m`, `2h`, `1d`, `1h30m`");

  const days = parseInt(match[1] ?? "0", 10);
  const hours = parseInt(match[2] ?? "0", 10);
  const minutes = parseInt(match[3] ?? "0", 10);
  const seconds = parseInt(match[4] ?? "0", 10);

  const ms = ((days * 24 + hours) * 60 + minutes) * 60 * 1000 + seconds * 1000;
  if (ms <= 0) throw new Error("Durasi harus lebih dari 0.");
  if (ms > 7 * 24 * 60 * 60 * 1000) throw new Error("Durasi maksimal 7 hari.");

  return ms;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}h`);
  if (hours > 0) parts.push(`${hours}j`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0) parts.push(`${seconds}d`);

  return parts.join(" ") || "0d";
}
