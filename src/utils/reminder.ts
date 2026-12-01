import fs from "fs";
import path from "path";
import { config } from "../config.js";

export interface Reminder {
  id: number;
  chatId: number;
  userId: number;
  text: string;
  fireAt: number; // timestamp ms
  threadId?: number;
}

let reminders: Reminder[] = [];
let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

type SendFn = (chatId: number, text: string, threadId?: number) => Promise<void>;
let sendFn: SendFn;

export function initReminders(fn: SendFn): void {
  sendFn = fn;
  load();
  scheduleAll();
}

function load(): void {
  try {
    const raw = fs.readFileSync(config.remindersFile, "utf-8");
    const data = JSON.parse(raw) as { reminders: Reminder[]; nextId: number };
    reminders = data.reminders ?? [];
    nextId = data.nextId ?? 1;
  } catch {
    reminders = [];
    nextId = 1;
  }
}

function save(): void {
  const dir = path.dirname(config.remindersFile);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = config.remindersFile + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify({ reminders, nextId }, null, 2));
  fs.renameSync(tmp, config.remindersFile);
}

function scheduleAll(): void {
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  const toRemove: number[] = [];

  for (const r of reminders) {
    const delay = r.fireAt - now;
    if (delay <= 0 && now - r.fireAt <= oneHour) {
      void sendFn(r.chatId, `⏰ Pengingat: ${r.text}`, r.threadId);
      toRemove.push(r.id);
    } else if (delay <= 0) {
      toRemove.push(r.id);
    } else {
      schedule(r);
    }
  }

  if (toRemove.length > 0) {
    reminders = reminders.filter((r) => !toRemove.includes(r.id));
    save();
  }
}

function schedule(r: Reminder): void {
  const delay = r.fireAt - Date.now();
  const timer = setTimeout(() => {
    void sendFn(r.chatId, `⏰ Pengingat: ${r.text}`, r.threadId);
    reminders = reminders.filter((x) => x.id !== r.id);
    timers.delete(r.id);
    save();
  }, delay);
  timers.set(r.id, timer);
}

export function addReminder(chatId: number, userId: number, text: string, delayMs: number, threadId?: number): Reminder {
  const r: Reminder = {
    id: nextId++,
    chatId,
    userId,
    text,
    fireAt: Date.now() + delayMs,
    threadId,
  };
  reminders.push(r);
  save();
  schedule(r);
  return r;
}

export function listReminders(chatId: number): Reminder[] {
  return reminders.filter((r) => r.chatId === chatId);
}

export function cancelReminder(chatId: number, id: number): boolean {
  const idx = reminders.findIndex((r) => r.id === id && r.chatId === chatId);
  if (idx === -1) return false;
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  reminders.splice(idx, 1);
  save();
  return true;
}
