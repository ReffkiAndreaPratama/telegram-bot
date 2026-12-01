import { Bot } from "grammy";
import { commands } from "./commands.js";
import { askAI, clearHistory, getHistory, getUserMode, setUserMode, SKILLS } from "./utils/ai.js";

export function createBot(token: string): Bot {
  const bot = new Bot(token);

  // ─── Daftarkan semua command handler ───────────────────────────────────────
  for (const cmd of commands) {
    bot.command(cmd.name, cmd.handler);
  }

  // ─── /ai ───────────────────────────────────────────────────────────────────
  bot.command("ai", async (ctx) => {
    const q = ctx.match?.trim();
    if (!q) {
      await ctx.reply("💬 Contoh: /ai apa itu machine learning?\n\nAtau chat langsung di DM — aku balas otomatis!\nGunakan /skill untuk pilih mode AI.");
      return;
    }
    await ctx.replyWithChatAction("typing");
    const thinking = await ctx.reply("🤔 Sedang berpikir...");
    const reply = await askAI(ctx.from!.id, q);
    await ctx.api.editMessageText(ctx.chat.id, thinking.message_id, reply.slice(0, 4096));
  });

  // ─── /skill ────────────────────────────────────────────────────────────────
  bot.command("skill", async (ctx) => {
    const arg = ctx.match?.trim().toLowerCase();
    const currentMode = getUserMode(ctx.from!.id);

    if (!arg) {
      // Tampilkan daftar skill
      const skillList = Object.entries(SKILLS).map(([key, s]) =>
        `${s.emoji} /skill ${key} — ${s.name}${key === currentMode ? " ✅" : ""}`
      ).join("\n");
      await ctx.reply(
        `🎯 *Pilih Skill AI*\n\nMode aktif: *${SKILLS[currentMode]?.emoji} ${SKILLS[currentMode]?.name}*\n\n${skillList}\n\nContoh: /skill coding`,
        { parse_mode: "Markdown" }
      );
      return;
    }

    if (!SKILLS[arg]) {
      await ctx.reply(`❌ Skill tidak ditemukan. Ketik /skill untuk lihat daftar.`);
      return;
    }

    setUserMode(ctx.from!.id, arg);
    clearHistory(ctx.from!.id);
    const skill = SKILLS[arg]!;
    await ctx.reply(
      `✅ Mode diubah ke *${skill.emoji} ${skill.name}*\n\nMemory direset. Siap membantu dengan skill ${skill.name}!`,
      { parse_mode: "Markdown" }
    );
  });

  // ─── /newchat ──────────────────────────────────────────────────────────────
  bot.command("newchat", async (ctx) => {
    clearHistory(ctx.from!.id);
    const mode = getUserMode(ctx.from!.id);
    const skill = SKILLS[mode] ?? SKILLS.default!;
    await ctx.reply(`🔄 Memory direset!\nMode aktif: ${skill.emoji} ${skill.name}`);
  });

  // ─── /history ─────────────────────────────────────────────────────────────
  bot.command("history", async (ctx) => {
    const h = getHistory(ctx.from!.id);
    const mode = getUserMode(ctx.from!.id);
    const skill = SKILLS[mode] ?? SKILLS.default!;
    if (!h.length) { await ctx.reply("📭 Belum ada riwayat percakapan."); return; }
    await ctx.reply(`📜 ${Math.floor(h.length / 2)} pesan dalam memory\n${skill.emoji} Mode: ${skill.name}\n\nKetik /newchat untuk reset.`);
  });

  // ─── /imagine ─────────────────────────────────────────────────────────────
  bot.command("imagine", async (ctx) => {
    const prompt = ctx.match?.trim();
    if (!prompt) { await ctx.reply("❌ Contoh: /imagine pemandangan gunung saat senja"); return; }
    const thinking = await ctx.reply("🎨 Sedang generate gambar...");
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&enhance=true`;
    try {
      const res = await fetch(url);
      const buffer = Buffer.from(await res.arrayBuffer());
      await ctx.api.deleteMessage(ctx.chat.id, thinking.message_id);
      await ctx.replyWithPhoto({ source: buffer }, { caption: `🎨 ${prompt}` });
    } catch {
      await ctx.api.editMessageText(ctx.chat.id, thinking.message_id, `🎨 ${prompt}\n\n${url}`);
    }
  });

  // ─── Callback tombol inline ────────────────────────────────────────────────
  bot.callbackQuery("help", async (ctx) => { await ctx.answerCallbackQuery(); const c = commands.find(x => x.name === "help"); if (c) await c.handler(ctx); });
  bot.callbackQuery("ping", async (ctx) => { await ctx.answerCallbackQuery(); const c = commands.find(x => x.name === "ping"); if (c) await c.handler(ctx); });
  bot.callbackQuery("id", async (ctx) => { await ctx.answerCallbackQuery(); const c = commands.find(x => x.name === "id"); if (c) await c.handler(ctx); });
  bot.callbackQuery("info", async (ctx) => { await ctx.answerCallbackQuery(); const c = commands.find(x => x.name === "info"); if (c) await c.handler(ctx); });

  // ─── Pesan teks biasa → AI Agent ──────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;

    // Di grup: hanya balas jika di-mention atau reply ke bot
    if (ctx.chat.type !== "private") {
      const botUsername = ctx.me.username;
      const isMentioned = ctx.message.text.includes(`@${botUsername}`);
      const isReplyToBot = ctx.message.reply_to_message?.from?.id === ctx.me.id;
      if (!isMentioned && !isReplyToBot) return;
    }

    await ctx.replyWithChatAction("typing");

    const text = ctx.message.text.replace(new RegExp(`@${ctx.me.username}`, "gi"), "").trim();
    if (!text) return;

    try {
      const mode = getUserMode(ctx.from!.id);
      const skill = SKILLS[mode] ?? SKILLS.default!;
      const reply = await askAI(ctx.from!.id, text);

      // Pecah jika > 4096 karakter
      if (reply.length <= 4096) {
        await ctx.reply(reply, { reply_to_message_id: ctx.message.message_id });
      } else {
        const chunks = reply.match(/.{1,4000}/gs) ?? [];
        for (const chunk of chunks) await ctx.reply(chunk);
      }
    } catch (e) {
      console.error("[AI Reply]", e);
      await ctx.reply("❌ Maaf, terjadi error. Coba lagi nanti.");
    }
  });

  // ─── Error handler ─────────────────────────────────────────────────────────
  bot.catch((err) => { console.error("Bot error:", err.message); });

  return bot;
}

export function createBot(token: string): Bot {
  const bot = new Bot(token);

  // ─── Daftarkan semua command handler ───────────────────────────────────────
  for (const cmd of commands) {
    bot.command(cmd.name, cmd.handler);
  }

  // ─── Command AI khusus ─────────────────────────────────────────────────────
  bot.command("ai", async (ctx) => {
    const q = ctx.match?.trim();
    if (!q) {
      await ctx.reply("💬 Ketik pertanyaanmu setelah /ai\nContoh: /ai apa itu machine learning?\n\nAtau chat langsung di chat pribadi — aku akan balas otomatis!");
      return;
    }
    const thinking = await ctx.reply("🤔 Sedang berpikir...");
    const reply = await askAI(ctx.from!.id, q);
    await ctx.api.editMessageText(ctx.chat.id, thinking.message_id, reply);
  });

  bot.command("newchat", async (ctx) => {
    clearHistory(ctx.from!.id);
    await ctx.reply("🔄 Percakapan AI direset! Mulai topik baru.");
  });

  bot.command("history", async (ctx) => {
    const h = getHistory(ctx.from!.id);
    if (!h.length) { await ctx.reply("📭 Belum ada riwayat percakapan."); return; }
    await ctx.reply(`📜 Kamu punya ${Math.floor(h.length / 2)} pesan dalam memory AI.\nKetik /newchat untuk reset.`);
  });

  bot.command("imagine", async (ctx) => {
    const prompt = ctx.match?.trim();
    if (!prompt) { await ctx.reply("❌ Contoh: /imagine pemandangan gunung saat senja"); return; }
    const thinking = await ctx.reply("🎨 Sedang generate gambar...");
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&enhance=true`;
    try {
      const res = await fetch(url);
      const buffer = Buffer.from(await res.arrayBuffer());
      await ctx.api.deleteMessage(ctx.chat.id, thinking.message_id);
      await ctx.replyWithPhoto({ source: buffer }, { caption: `🎨 ${prompt}` });
    } catch {
      await ctx.api.editMessageText(ctx.chat.id, thinking.message_id, `🎨 ${prompt}\n\n${url}`);
    }
  });

  // ─── Callback tombol inline ────────────────────────────────────────────────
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

  // ─── Pesan teks biasa → AI Agent ──────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;

    // Di grup: hanya balas jika di-mention atau reply ke bot
    if (ctx.chat.type !== "private") {
      const botUsername = ctx.me.username;
      const isMentioned = ctx.message.text.includes(`@${botUsername}`);
      const isReplyToBot = ctx.message.reply_to_message?.from?.id === ctx.me.id;
      if (!isMentioned && !isReplyToBot) return;
    }

    // Kirim "sedang mengetik..."
    await ctx.replyWithChatAction("typing");

    const text = ctx.message.text.replace(new RegExp(`@${ctx.me.username}`, "gi"), "").trim();
    if (!text) return;

    try {
      const reply = await askAI(ctx.from!.id, text);
      // Pecah jika > 4096 karakter
      if (reply.length <= 4096) {
        await ctx.reply(reply, { reply_to_message_id: ctx.message.message_id });
      } else {
        const chunks = reply.match(/.{1,4000}/gs) ?? [];
        for (const chunk of chunks) {
          await ctx.reply(chunk);
        }
      }
    } catch (e) {
      console.error("[AI Reply]", e);
      await ctx.reply("❌ Maaf, terjadi error. Coba lagi nanti.");
    }
  });

  // ─── Error handler ─────────────────────────────────────────────────────────
  bot.catch((err) => {
    console.error("Bot error:", err.message);
  });

  return bot;
}
