import fs from "fs";
import path from "path";

const DATA_DIR = process.env.DATA_DIR ?? "./data";

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function readDB<T>(filename: string, defaultValue: T): T {
  ensureDir();
  const file = path.join(DATA_DIR, filename);
  if (!fs.existsSync(file)) return defaultValue;
  try { return JSON.parse(fs.readFileSync(file, "utf-8")) as T; }
  catch { return defaultValue; }
}

export function writeDB<T>(filename: string, data: T): void {
  ensureDir();
  const file = path.join(DATA_DIR, filename);
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}
