import type { Api } from "grammy";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { escapeHtml } from "./utils/format.js";

export interface StoredReminder {
  id: number;
  chatId: number;
  userId?: number;
  userName: string;
  text: string;
  dueAt: number;
  createdAt: number;
}

interface PersistedReminders {
  version: 1;
  nextId: number;
  items: StoredReminder[];
}

interface ActiveReminder {
  entry: StoredReminder;
  timer?: NodeJS.Timeout;
}

const FILE =
  process.env.REMINDERS_FILE?.trim() || resolve(process.cwd(), "data", "reminders.json");

/** Pengingat yang sudah terlewat lebih lama dari ini dibuang saat startup. */
const STALE_AFTER_MS = 60 * 60 * 1_000;

function emptyData(): PersistedReminders {
  return { version: 1, nextId: 1, items: [] };
}

function mentionUser(userId: number | undefined, name: string): string {
  const safeName = escapeHtml(name);
  return userId
    ? `<a href="tg://user?id=${userId}">${safeName}</a>`
    : safeName;
}

/** Penyimpanan reminder berbasis JSON + timer. Tidak ada dependency database. */
class ReminderStore {
  private readonly items = new Map<string, ActiveReminder>();
  private api?: Api;
  private nextId = 1;

  private key(chatId: number, id: number): string {
    return `${chatId}:${id}`;
  }

  /** Dipanggil sekali sebelum bot.start(). Menjadwalkan ulang reminder yang masih aktif. */
  restore(api: Api): void {
    if (this.api) return;
    this.api = api;

    const data = this.read();
    this.nextId = data.nextId;
    const now = Date.now();

    for (const entry of data.items) {
      if (
        !Number.isSafeInteger(entry.id) ||
        !Number.isSafeInteger(entry.chatId) ||
        typeof entry.text !== "string" ||
        !Number.isFinite(entry.dueAt)
      ) {
        continue;
      }

      if (entry.dueAt <= now - STALE_AFTER_MS) continue;

      const key = this.key(entry.chatId, entry.id);
      this.items.set(key, { entry });
      this.schedule(key, Math.max(0, entry.dueAt - now));
      this.nextId = Math.max(this.nextId, entry.id + 1);
    }

    // Tulis ulang untuk membuang entri kedaluwarsa/korup.
    this.save();
  }

  create(input: Omit<StoredReminder, "id" | "createdAt">): StoredReminder {
    const entry: StoredReminder = {
      ...input,
      id: this.nextId++,
      createdAt: Date.now(),
    };
    const key = this.key(entry.chatId, entry.id);
    this.items.set(key, { entry });
    this.schedule(key, Math.max(0, entry.dueAt - Date.now()));
    this.save();
    return entry;
  }

  cancel(chatId: number, id: number): boolean {
    const key = this.key(chatId, id);
    const item = this.items.get(key);
    if (!item) return false;

    if (item.timer) clearTimeout(item.timer);
    this.items.delete(key);
    this.save();
    return true;
  }

  listForChat(chatId: number, now = Date.now()): StoredReminder[] {
    return [...this.items.values()]
      .map((item) => item.entry)
      .filter((entry) => entry.chatId === chatId && entry.dueAt > now)
      .sort((a, b) => a.dueAt - b.dueAt);
  }

  count(): number {
    return this.items.size;
  }

  private schedule(key: string, ms: number): void {
    const item = this.items.get(key);
    if (!item) return;
    if (item.timer) clearTimeout(item.timer);
    item.timer = setTimeout(() => this.fire(key), ms);
  }

  private fire(key: string): void {
    const item = this.items.get(key);
    if (!item) return;

    this.items.delete(key);
    this.save();

    const entry = item.entry;
    const message = [
      "⏰ <b>Pengingat!</b>",
      "",
      `${mentionUser(entry.userId, entry.userName)}, kamu meminta pengingat:`,
      `<blockquote>${escapeHtml(entry.text)}</blockquote>`,
    ].join("\n");

    void this.api
      ?.sendMessage(entry.chatId, message, {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      })
      .catch((error: unknown) => {
        console.error(`[reminder] Gagal mengirim pengingat ${key}:`, error);
      });
  }

  private read(): PersistedReminders {
    if (!existsSync(FILE)) return emptyData();
    try {
      const parsed = JSON.parse(readFileSync(FILE, "utf8")) as Partial<PersistedReminders>;
      if (parsed.version !== 1 || !Array.isArray(parsed.items)) return emptyData();
      return {
        version: 1,
        nextId: Number.isSafeInteger(parsed.nextId) ? Number(parsed.nextId) : 1,
        items: parsed.items,
      };
    } catch (error) {
      console.error(`[reminder] Gagal membaca ${FILE}, data diabaikan:`, error);
      return emptyData();
    }
  }

  private save(): void {
    const data: PersistedReminders = {
      version: 1,
      nextId: this.nextId,
      items: [...this.items.values()].map((item) => item.entry),
    };

    try {
      mkdirSync(dirname(FILE), { recursive: true });
      const temp = `${FILE}.${process.pid}.tmp`;
      writeFileSync(temp, JSON.stringify(data, null, 2), "utf8");
      renameSync(temp, FILE);
    } catch (error) {
      console.error(`[reminder] Gagal menyimpan ${FILE}:`, error);
    }
  }
}

export const reminderStore = new ReminderStore();
