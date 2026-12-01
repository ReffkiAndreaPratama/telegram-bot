import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("reminderStore: dibuat, dikirim, dihapus, dan dipersisten", async () => {
  const dir = mkdtempSync(join(tmpdir(), "bot-telegram-"));
  const file = join(dir, "reminders.json");
  process.env.REMINDERS_FILE = file;

  const { reminderStore } = await import("../src/reminders.ts");
  const sent: string[] = [];
  const api = {
    sendMessage: async (_chatId: number, text: string) => {
      sent.push(text);
      return { message_id: 1, chat: { id: 1 } };
    },
  };

  reminderStore.restore(api as never);
  const created = reminderStore.create({
    chatId: 1,
    userId: 2,
    userName: "Tester",
    text: "minum air",
    dueAt: Date.now() + 80,
  });

  assert.equal(created.id, 1);
  assert.equal(reminderStore.count(), 1);
  assert.equal(reminderStore.listForChat(1).length, 1);
  assert.equal(reminderStore.listForChat(999).length, 0);

  await new Promise((resolve) => setTimeout(resolve, 250));

  assert.equal(sent.length, 1);
  assert.match(sent[0]!, /minum air/);
  assert.equal(reminderStore.count(), 0);

  const persisted = JSON.parse(readFileSync(file, "utf8")) as {
    nextId: number;
    items: unknown[];
  };
  assert.equal(persisted.nextId, 2);
  assert.equal(persisted.items.length, 0);

  rmSync(dir, { recursive: true, force: true });
});
