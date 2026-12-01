import { config } from "./config.js";
import { createBot } from "./bot.js";
import { initReminders } from "./utils/reminder.js";
import { commands } from "./commands.js";

const bot = createBot(config.botToken);

// Inisialisasi reminder dengan fungsi kirim pesan
initReminders(async (chatId, text, threadId) => {
  await bot.api.sendMessage(chatId, text, {
    message_thread_id: threadId,
  });
});

// Daftarkan menu perintah ke Telegram
await bot.api.setMyCommands([
  ...commands
    .filter((c) => c.name !== "start")
    .map((c) => ({ command: c.name, description: c.description })),
  { command: "ai", description: "Chat dengan AI — /ai [pertanyaan]" },
  { command: "skill", description: "Pilih skill AI (coding/skripsi/menulis/dll)" },
  { command: "imagine", description: "Generate gambar AI — /imagine [deskripsi]" },
  { command: "newchat", description: "Reset memory percakapan AI" },
  { command: "history", description: "Lihat riwayat & mode AI aktif" },
]);

// Graceful shutdown
const shutdown = async (signal: string) => {
  console.log(`\n${signal} diterima, menghentikan bot...`);
  bot.stop();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

console.log("🤖 Bot Telegram berjalan...");
await bot.start({
  onStart: (info) => {
    console.log(`✅ Login sebagai @${info.username}`);
  },
});
