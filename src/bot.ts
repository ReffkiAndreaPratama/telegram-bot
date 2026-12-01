import { Bot } from "grammy";
import { commands } from "./commands.js";

export function createBot(token: string): Bot {
  const bot = new Bot(token);

  // Daftarkan semua command handler
  for (const cmd of commands) {
    bot.command(cmd.name, cmd.handler);
  }

  // Callback tombol inline
  bot.callbackQuery("help", async (ctx) => {
    await ctx.answerCallbackQuery();
    const helpCmd = commands.find((c) => c.name === "help");
    if (helpCmd) await helpCmd.handler(ctx);
  });

  bot.callbackQuery("ping", async (ctx) => {
    await ctx.answerCallbackQuery();
    const pingCmd = commands.find((c) => c.name === "ping");
    if (pingCmd) await pingCmd.handler(ctx);
  });

  bot.callbackQuery("id", async (ctx) => {
    await ctx.answerCallbackQuery();
    const idCmd = commands.find((c) => c.name === "id");
    if (idCmd) await idCmd.handler(ctx);
  });

  bot.callbackQuery("info", async (ctx) => {
    await ctx.answerCallbackQuery();
    const infoCmd = commands.find((c) => c.name === "info");
    if (infoCmd) await infoCmd.handler(ctx);
  });

  // Pesan teks biasa (bukan command)
  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    // Di grup, abaikan pesan non-command
    if (ctx.chat.type !== "private") return;
    await ctx.reply(
      "Ketik /help untuk melihat daftar perintah yang tersedia.",
    );
  });

  // Error handler
  bot.catch((err) => {
    console.error("Bot error:", err.message);
  });

  return bot;
}
