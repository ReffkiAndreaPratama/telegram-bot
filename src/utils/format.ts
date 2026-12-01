/** Escape teks pengguna agar aman dipakai dengan parse_mode HTML. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** Potong teks panjang dengan elipsis. */
export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, Math.max(0, max - 1))}…`;
}

/** Nama tampilan user yang aman (fallback ke username/id). */
export function displayName(from?: {
  first_name?: string;
  username?: string;
  id?: number;
}): string {
  if (!from) return "pengguna";
  return from.first_name || from.username || String(from.id ?? "pengguna");
}
