import type { Context } from "grammy";
import { calculate, formatNumber } from "./utils/math.js";
import { rollDice } from "./utils/dice.js";
import { parseDuration, formatDuration } from "./utils/duration.js";
import { addReminder, listReminders, cancelReminder } from "./utils/reminder.js";
import { escapeHtml, displayName } from "./utils/format.js";

const startTime = Date.now();

export interface CommandDefinition {
  name: string;
  description: string;
  handler: (ctx: Context) => Promise<void>;
}

function commandArgs(ctx: Context): string {
  const match = ctx.match;
  if (typeof match === "string") return match.trim();
  return "";
}

// ─── /start ───────────────────────────────────────────────────────────────────
const start: CommandDefinition = {
  name: "start",
  description: "Mulai bot & lihat tombol cepat",
  handler: async (ctx) => {
    const name = displayName(ctx.from);
    await ctx.reply(
      `Halo, <b>${escapeHtml(name)}</b>! 👋\n\nAku bot serba guna. Ketik /help untuk daftar perintah lengkap.`,
      {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📋 Bantuan", callback_data: "help" },
              { text: "🏓 Ping", callback_data: "ping" },
            ],
            [
              { text: "🆔 ID Saya", callback_data: "id" },
              { text: "ℹ️ Info Bot", callback_data: "info" },
            ],
          ],
        },
      }
    );
  },
};

// ─── /help ────────────────────────────────────────────────────────────────────
const help: CommandDefinition = {
  name: "help",
  description: "Daftar semua perintah",
  handler: async (ctx) => {
    await ctx.reply(
      `<b>📋 Daftar Perintah</b>\n\n` +
      `<b>🎮 Umum</b>\n` +
      `/start — Sambutan\n` +
      `/help — Daftar perintah\n` +
      `/ping — Cek latensi\n` +
      `/id — Lihat chat/user ID\n` +
      `/info — Status bot\n\n` +
      `<b>🧮 Alat</b>\n` +
      `/calc [ekspresi] — Kalkulator\n` +
      `/qr [teks] — Buat QR code\n` +
      `/shorturl [url] — Persingkat URL\n` +
      `/suhu [angka+satuan] — Konversi suhu\n` +
      `/bmi [berat] [tinggi] — Hitung BMI\n` +
      `/password [panjang] — Generate password\n` +
      `/encode [teks] — Encode Base64\n` +
      `/decode [teks] — Decode Base64\n` +
      `/warna [hex] — Info warna hex\n\n` +
      `<b>🎲 Hiburan & Game</b>\n` +
      `/roll [NdM] — Lempar dadu\n` +
      `/coinflip — Lempar koin\n` +
      `/joke — Lelucon acak\n` +
      `/quote — Kutipan inspiratif\n` +
      `/fact — Fakta acak\n` +
      `/tebakangka — Game tebak angka\n` +
      `/tebakkata — Game tebak kata\n` +
      `/poll [pertanyaan]? [opsi] — Buat polling\n\n` +
      `<b>⏰ Pengingat & Waktu</b>\n` +
      `/remind [durasi] [pesan] — Buat pengingat\n` +
      `/reminders — Daftar pengingat\n` +
      `/cancelreminder [id] — Batalkan pengingat\n` +
      `/hitungmundur [tanggal] — Hitung mundur\n\n` +
      `<b>🌤 Cuaca & Info</b>\n` +
      `/cuaca [kota] — Cek cuaca\n` +
      `/kurs [mata uang] — Kurs mata uang\n` +
      `/wiki [topik] — Ringkasan Wikipedia`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /ping ────────────────────────────────────────────────────────────────────
const ping: CommandDefinition = {
  name: "ping",
  description: "Cek latensi round-trip",
  handler: async (ctx) => {
    const sent = Date.now();
    const msg = await ctx.reply("🏓 Pong!");
    const latency = Date.now() - sent;
    await ctx.api.editMessageText(
      msg.chat.id,
      msg.message_id,
      `🏓 Pong! <code>${latency}ms</code>`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /id ──────────────────────────────────────────────────────────────────────
const id: CommandDefinition = {
  name: "id",
  description: "Lihat chat ID, user ID, tipe chat",
  handler: async (ctx) => {
    const chat = ctx.chat;
    const from = ctx.from;
    const threadId = ctx.message?.message_thread_id;

    let text = `<b>🆔 Informasi ID</b>\n\n`;
    text += `Chat ID: <code>${chat?.id}</code>\n`;
    text += `Tipe: <code>${chat?.type}</code>\n`;
    if (from) {
      text += `User ID: <code>${from.id}</code>\n`;
      text += `Username: ${from.username ? `@${from.username}` : "-"}\n`;
    }
    if (threadId) text += `Thread ID: <code>${threadId}</code>\n`;

    await ctx.reply(text, { parse_mode: "HTML" });
  },
};

// ─── /calc ────────────────────────────────────────────────────────────────────
const calc: CommandDefinition = {
  name: "calc",
  description: "Kalkulator aman, contoh: /calc (12+8)*3",
  handler: async (ctx) => {
    const expr = commandArgs(ctx);
    if (!expr) {
      await ctx.reply("Contoh: <code>/calc (12 + 8) * 3</code>", { parse_mode: "HTML" });
      return;
    }
    try {
      const result = calculate(expr);
      await ctx.reply(
        `🧮 <code>${escapeHtml(expr)}</code>\n= <b>${formatNumber(result)}</b>`,
        { parse_mode: "HTML" }
      );
    } catch (e: unknown) {
      await ctx.reply(`❌ ${e instanceof Error ? e.message : "Error tidak diketahui"}`);
    }
  },
};

// ─── /roll ────────────────────────────────────────────────────────────────────
const roll: CommandDefinition = {
  name: "roll",
  description: "Lempar dadu, contoh: /roll 2d6",
  handler: async (ctx) => {
    const input = commandArgs(ctx) || "1d6";
    try {
      const { rolls, total, notation } = rollDice(input);
      const rollsStr = rolls.length > 1 ? ` (${rolls.join(", ")})` : "";
      await ctx.reply(`🎲 <b>${notation}</b>: <b>${total}</b>${rollsStr}`, { parse_mode: "HTML" });
    } catch (e: unknown) {
      await ctx.reply(`❌ ${e instanceof Error ? e.message : "Error"}`);
    }
  },
};

// ─── /coinflip ────────────────────────────────────────────────────────────────
const coinflip: CommandDefinition = {
  name: "coinflip",
  description: "Lempar koin",
  handler: async (ctx) => {
    const result = Math.random() < 0.5 ? "🪙 Angka" : "👑 Gambar";
    await ctx.reply(`Hasil: <b>${result}</b>`, { parse_mode: "HTML" });
  },
};

// ─── /joke ────────────────────────────────────────────────────────────────────
const jokes = [
  "Kenapa programmer suka pakai kacamata? Karena mereka tidak bisa C# 🤓",
  "Kenapa ayam nyebrang jalan? Karena mau ke sisi lain array 🐔",
  "Berapa banyak programmer yang dibutuhkan untuk ganti bola lampu? Tidak ada, itu masalah hardware 💡",
  "Kenapa programmer tidak suka alam? Terlalu banyak bug 🐛",
  "HTTP 418: I'm a teapot ☕",
  "Ada 10 jenis orang: yang mengerti biner dan yang tidak 😄",
  "Kenapa Java? Karena C++ pun tidak mau pakai pointer 😅",
  "Git commit -m 'fix bug' — padahal buat bug baru 🐞",
  "Kenapa programmer selalu bingung? Karena 0 == false tapi 1 != true di PHP 😂",
  "Deadline besok, baru mulai tadi malam. Ini bukan prokrastinasi, ini efisiensi! ⏰",
];

const joke: CommandDefinition = {
  name: "joke",
  description: "Lelucon acak",
  handler: async (ctx) => {
    const j = jokes[Math.floor(Math.random() * jokes.length)];
    await ctx.reply(`😄 ${j}`);
  },
};

// ─── /quote ───────────────────────────────────────────────────────────────────
const quotes = [
  { text: "Kode yang baik adalah dokumentasinya sendiri.", author: "Steve McConnell" },
  { text: "Pertama, selesaikan masalahnya. Lalu, tulis kodenya.", author: "John Johnson" },
  { text: "Bukan bug, itu fitur yang tidak terdokumentasi.", author: "Anonim" },
  { text: "Setiap ahli dulunya adalah pemula.", author: "Helen Hayes" },
  { text: "Kesempatan tidak datang, ia diciptakan.", author: "Chris Grosser" },
  { text: "Jatuh tujuh kali, bangkit delapan kali.", author: "Pepatah Jepang" },
  { text: "Mimpi bukan yang kamu lihat saat tidur, tapi yang tidak membiarkanmu tidur.", author: "A.P.J. Abdul Kalam" },
  { text: "Sukses adalah hasil dari persiapan, kerja keras, dan belajar dari kegagalan.", author: "Colin Powell" },
];

const quote: CommandDefinition = {
  name: "quote",
  description: "Kutipan inspiratif acak",
  handler: async (ctx) => {
    const q = quotes[Math.floor(Math.random() * quotes.length)];
    await ctx.reply(`💬 <i>"${escapeHtml(q!.text)}"</i>\n\n— <b>${escapeHtml(q!.author)}</b>`, {
      parse_mode: "HTML",
    });
  },
};

// ─── /fact ────────────────────────────────────────────────────────────────────
const facts = [
  "Madu tidak pernah basi. Arkeolog menemukan madu berusia 3000 tahun di Mesir yang masih bisa dimakan.",
  "Gurita memiliki 3 jantung dan darahnya berwarna biru.",
  "Pisang secara teknis adalah buah beri, tapi stroberi bukan.",
  "Vinegar adalah satu-satunya makanan yang tidak bisa busuk.",
  "Sidik jari koala hampir identik dengan manusia.",
  "Kucing tidak bisa merasakan rasa manis.",
  "Rata-rata manusia berjalan sekitar 160.000 km seumur hidup — setara 4 kali keliling bumi.",
  "Air hangat membeku lebih cepat dari air dingin (Efek Mpemba).",
  "Semut tidak pernah tidur.",
  "Cokelat panas pertama kali diminum oleh suku Maya sekitar 2500 tahun lalu.",
];

const fact: CommandDefinition = {
  name: "fact",
  description: "Fakta acak yang menarik",
  handler: async (ctx) => {
    const f = facts[Math.floor(Math.random() * facts.length)];
    await ctx.reply(`🧠 <b>Fakta:</b> ${f}`, { parse_mode: "HTML" });
  },
};

// ─── /remind ──────────────────────────────────────────────────────────────────
const remind: CommandDefinition = {
  name: "remind",
  description: "Buat pengingat, contoh: /remind 10m minum air",
  handler: async (ctx) => {
    const args = commandArgs(ctx);
    if (!args) {
      await ctx.reply(
        "Contoh penggunaan:\n<code>/remind 30s cek notifikasi</code>\n<code>/remind 10m minum air</code>\n<code>/remind 2h olahraga</code>\n<code>/remind 1d bayar listrik</code>",
        { parse_mode: "HTML" }
      );
      return;
    }

    const spaceIdx = args.indexOf(" ");
    if (spaceIdx === -1) {
      await ctx.reply("❌ Format: <code>/remind [durasi] [pesan]</code>", { parse_mode: "HTML" });
      return;
    }

    const durationStr = args.slice(0, spaceIdx);
    const text = args.slice(spaceIdx + 1).trim();

    if (!text) {
      await ctx.reply("❌ Pesan pengingat tidak boleh kosong.");
      return;
    }

    try {
      const ms = parseDuration(durationStr);
      const chatId = ctx.chat!.id;
      const userId = ctx.from!.id;
      const threadId = ctx.message?.message_thread_id;
      const r = addReminder(chatId, userId, text, ms, threadId);
      await ctx.reply(
        `✅ Pengingat #${r.id} dibuat!\n⏳ Akan diingatkan dalam <b>${formatDuration(ms)}</b>\n📝 ${escapeHtml(text)}`,
        { parse_mode: "HTML" }
      );
    } catch (e: unknown) {
      await ctx.reply(`❌ ${e instanceof Error ? e.message : "Error"}`);
    }
  },
};

// ─── /reminders ───────────────────────────────────────────────────────────────
const reminders: CommandDefinition = {
  name: "reminders",
  description: "Daftar pengingat aktif di chat ini",
  handler: async (ctx) => {
    const chatId = ctx.chat!.id;
    const list = listReminders(chatId);
    if (list.length === 0) {
      await ctx.reply("Tidak ada pengingat aktif.");
      return;
    }
    const lines = list.map((r) => {
      const timeLeft = r.fireAt - Date.now();
      return `#${r.id} — ${escapeHtml(r.text)} (${formatDuration(Math.max(0, timeLeft))} lagi)`;
    });
    await ctx.reply(`<b>⏰ Pengingat Aktif</b>\n\n${lines.join("\n")}`, { parse_mode: "HTML" });
  },
};

// ─── /cancelreminder ──────────────────────────────────────────────────────────
const cancelreminder: CommandDefinition = {
  name: "cancelreminder",
  description: "Batalkan pengingat, contoh: /cancelreminder 1",
  handler: async (ctx) => {
    const arg = commandArgs(ctx);
    const id = parseInt(arg, 10);
    if (isNaN(id)) {
      await ctx.reply("Contoh: <code>/cancelreminder 1</code>", { parse_mode: "HTML" });
      return;
    }
    const ok = cancelReminder(ctx.chat!.id, id);
    await ctx.reply(ok ? `✅ Pengingat #${id} dibatalkan.` : `❌ Pengingat #${id} tidak ditemukan.`);
  },
};

// ─── /info ────────────────────────────────────────────────────────────────────
const info: CommandDefinition = {
  name: "info",
  description: "Uptime, memori, versi Node",
  handler: async (ctx) => {
    const uptimeMs = Date.now() - startTime;
    const uptimeSec = Math.floor(uptimeMs / 1000);
    const h = Math.floor(uptimeSec / 3600);
    const m = Math.floor((uptimeSec % 3600) / 60);
    const s = uptimeSec % 60;
    const mem = process.memoryUsage();
    const mb = (b: number) => (b / 1024 / 1024).toFixed(1);

    await ctx.reply(
      `<b>ℹ️ Info Bot</b>\n\n` +
      `⏱ Uptime: <code>${h}j ${m}m ${s}d</code>\n` +
      `🟢 Node.js: <code>${process.version}</code>\n` +
      `💾 RAM: <code>${mb(mem.rss)} MB</code> (heap: <code>${mb(mem.heapUsed)}/${mb(mem.heapTotal)} MB</code>)\n` +
      `📦 Platform: <code>${process.platform}</code>`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /qr ──────────────────────────────────────────────────────────────────────
const qr: CommandDefinition = {
  name: "qr",
  description: "Buat QR code dari teks/URL",
  handler: async (ctx) => {
    const text = commandArgs(ctx);
    if (!text) {
      await ctx.reply("Contoh: <code>/qr https://google.com</code>", { parse_mode: "HTML" });
      return;
    }
    const encoded = encodeURIComponent(text);
    const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encoded}`;
    await ctx.replyWithPhoto(url, {
      caption: `📷 QR Code untuk: <code>${escapeHtml(text)}</code>`,
      parse_mode: "HTML",
    });
  },
};

// ─── /shorturl ────────────────────────────────────────────────────────────────
const shorturl: CommandDefinition = {
  name: "shorturl",
  description: "Persingkat URL dengan TinyURL",
  handler: async (ctx) => {
    const url = commandArgs(ctx);
    if (!url) {
      await ctx.reply("Contoh: <code>/shorturl https://google.com</code>", { parse_mode: "HTML" });
      return;
    }
    try {
      new URL(url); // validasi
      const res = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`);
      if (!res.ok) throw new Error("Gagal mempersingkat URL");
      const short = await res.text();
      await ctx.reply(
        `🔗 URL asli: ${escapeHtml(url)}\n✂️ URL pendek: <b>${escapeHtml(short.trim())}</b>`,
        { parse_mode: "HTML" }
      );
    } catch {
      await ctx.reply("❌ URL tidak valid atau gagal dipersingkat.");
    }
  },
};

// ─── /cuaca ───────────────────────────────────────────────────────────────────
const cuaca: CommandDefinition = {
  name: "cuaca",
  description: "Cek cuaca sekarang, contoh: /cuaca Jakarta",
  handler: async (ctx) => {
    const city = commandArgs(ctx);
    if (!city) {
      await ctx.reply("Contoh: <code>/cuaca Jakarta</code>", { parse_mode: "HTML" });
      return;
    }
    try {
      const encoded = encodeURIComponent(city);
      const res = await fetch(
        `https://wttr.in/${encoded}?format=j1`
      );
      if (!res.ok) throw new Error("Kota tidak ditemukan");
      const data = await res.json() as {
        current_condition: Array<{
          temp_C: string;
          FeelsLikeC: string;
          humidity: string;
          windspeedKmph: string;
          weatherDesc: Array<{ value: string }>;
        }>;
        nearest_area: Array<{
          areaName: Array<{ value: string }>;
          country: Array<{ value: string }>;
        }>;
      };

      const cc = data.current_condition[0]!;
      const area = data.nearest_area[0]!;
      const desc = cc.weatherDesc[0]!.value;
      const areaName = area.areaName[0]!.value;
      const country = area.country[0]!.value;

      const weatherEmoji: Record<string, string> = {
        sunny: "☀️", clear: "🌙", cloudy: "☁️", overcast: "☁️",
        rain: "🌧️", drizzle: "🌦️", thunder: "⛈️", snow: "❄️",
        fog: "🌫️", mist: "🌫️", blizzard: "🌨️", sleet: "🌨️",
      };
      const emojiKey = Object.keys(weatherEmoji).find((k) => desc.toLowerCase().includes(k));
      const emoji = emojiKey ? weatherEmoji[emojiKey]! : "🌡️";

      await ctx.reply(
        `${emoji} <b>Cuaca di ${escapeHtml(areaName)}, ${escapeHtml(country)}</b>\n\n` +
        `🌡 Suhu: <b>${cc.temp_C}°C</b> (terasa ${cc.FeelsLikeC}°C)\n` +
        `💧 Kelembapan: <b>${cc.humidity}%</b>\n` +
        `💨 Angin: <b>${cc.windspeedKmph} km/jam</b>\n` +
        `📋 Kondisi: <b>${escapeHtml(desc)}</b>`,
        { parse_mode: "HTML" }
      );
    } catch {
      await ctx.reply("❌ Gagal mendapatkan data cuaca. Coba nama kota lain.");
    }
  },
};

// ─── /kurs ────────────────────────────────────────────────────────────────────
const kurs: CommandDefinition = {
  name: "kurs",
  description: "Kurs mata uang ke IDR, contoh: /kurs USD",
  handler: async (ctx) => {
    const currency = commandArgs(ctx).toUpperCase() || "USD";
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${currency}`);
      if (!res.ok) throw new Error("Gagal");
      const data = await res.json() as {
        result: string;
        rates: Record<string, number>;
        time_last_update_utc: string;
      };
      if (data.result !== "success") throw new Error("Mata uang tidak ditemukan");

      const idr = data.rates["IDR"];
      const usd = data.rates["USD"];
      const eur = data.rates["EUR"];
      const sgd = data.rates["SGD"];
      const myr = data.rates["MYR"];

      const fmt = (n: number | undefined) =>
        n ? `Rp ${Math.round(n).toLocaleString("id-ID")}` : "-";

      await ctx.reply(
        `💱 <b>Kurs 1 ${escapeHtml(currency)}</b>\n\n` +
        `🇮🇩 IDR: <b>${fmt(idr)}</b>\n` +
        `🇺🇸 USD: <b>${usd?.toFixed(4) ?? "-"}</b>\n` +
        `🇪🇺 EUR: <b>${eur?.toFixed(4) ?? "-"}</b>\n` +
        `🇸🇬 SGD: <b>${sgd?.toFixed(4) ?? "-"}</b>\n` +
        `🇲🇾 MYR: <b>${myr?.toFixed(4) ?? "-"}</b>\n\n` +
        `🕐 Update: ${escapeHtml(data.time_last_update_utc)}`,
        { parse_mode: "HTML" }
      );
    } catch {
      await ctx.reply(`❌ Mata uang <b>${escapeHtml(currency)}</b> tidak ditemukan. Coba: USD, EUR, JPY, SGD`, {
        parse_mode: "HTML",
      });
    }
  },
};

// ─── /wiki ────────────────────────────────────────────────────────────────────
const wiki: CommandDefinition = {
  name: "wiki",
  description: "Ringkasan Wikipedia, contoh: /wiki Indonesia",
  handler: async (ctx) => {
    const query = commandArgs(ctx);
    if (!query) {
      await ctx.reply("Contoh: <code>/wiki Indonesia</code>", { parse_mode: "HTML" });
      return;
    }
    try {
      const searchRes = await fetch(
        `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=1`
      );
      const searchData = await searchRes.json() as {
        query: { search: Array<{ title: string }> };
      };

      const title = searchData.query.search[0]?.title;
      if (!title) throw new Error("Tidak ditemukan");

      const summaryRes = await fetch(
        `https://id.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&titles=${encodeURIComponent(title)}&format=json`
      );
      const summaryData = await summaryRes.json() as {
        query: { pages: Record<string, { title: string; extract: string }> };
      };

      const page = Object.values(summaryData.query.pages)[0]!;
      const extract = page.extract?.slice(0, 800) ?? "Tidak ada ringkasan.";
      const wikiUrl = `https://id.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

      await ctx.reply(
        `📖 <b>${escapeHtml(page.title)}</b>\n\n${escapeHtml(extract)}...\n\n🔗 <a href="${wikiUrl}">Baca selengkapnya</a>`,
        { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
      );
    } catch {
      await ctx.reply("❌ Tidak ditemukan di Wikipedia Indonesia.");
    }
  },
};

// ─── /tebakangka ──────────────────────────────────────────────────────────────
const gameState = new Map<number, { answer: number; attempts: number }>();

const tebakangka: CommandDefinition = {
  name: "tebakangka",
  description: "Tebak angka 1–100, contoh: /tebakangka atau /tebakangka 42",
  handler: async (ctx) => {
    const chatId = ctx.chat!.id;
    const arg = commandArgs(ctx);

    if (!arg) {
      const answer = Math.floor(Math.random() * 100) + 1;
      gameState.set(chatId, { answer, attempts: 0 });
      await ctx.reply(
        `🎯 <b>Tebak Angka!</b>\n\nAku sudah pilih angka antara 1–100.\nKetik <code>/tebakangka [angka]</code> untuk menebak!\nContoh: <code>/tebakangka 50</code>`,
        { parse_mode: "HTML" }
      );
      return;
    }

    const game = gameState.get(chatId);
    if (!game) {
      await ctx.reply(`Belum ada game aktif. Ketik <code>/tebakangka</code> untuk mulai.`, { parse_mode: "HTML" });
      return;
    }

    const guess = parseInt(arg, 10);
    if (isNaN(guess) || guess < 1 || guess > 100) {
      await ctx.reply("❌ Masukkan angka antara 1–100.");
      return;
    }

    game.attempts++;

    if (guess === game.answer) {
      gameState.delete(chatId);
      await ctx.reply(
        `🎉 <b>Benar!</b> Angkanya memang <b>${game.answer}</b>!\nKamu berhasil dalam <b>${game.attempts}</b> percobaan.\n\nKetik <code>/tebakangka</code> untuk main lagi!`,
        { parse_mode: "HTML" }
      );
    } else if (guess < game.answer) {
      await ctx.reply(`📈 <b>${guess}</b> terlalu kecil! (percobaan ke-${game.attempts})`, { parse_mode: "HTML" });
    } else {
      await ctx.reply(`📉 <b>${guess}</b> terlalu besar! (percobaan ke-${game.attempts})`, { parse_mode: "HTML" });
    }
  },
};

// ─── /tebakkata ───────────────────────────────────────────────────────────────
const wordList = [
  { word: "kucing", hint: "hewan peliharaan yang suka meong" },
  { word: "laptop", hint: "perangkat komputer portabel" },
  { word: "mangga", hint: "buah tropis berwarna kuning/hijau" },
  { word: "masjid", hint: "tempat ibadah umat Islam" },
  { word: "kamera", hint: "alat untuk mengambil foto" },
  { word: "Jakarta", hint: "ibu kota Indonesia" },
  { word: "bendera", hint: "simbol kebangsaan sebuah negara" },
  { word: "komputer", hint: "mesin elektronik pengolah data" },
  { word: "hujan", hint: "air yang turun dari langit" },
  { word: "pantai", hint: "pinggiran laut yang berpasir" },
];

const wordGameState = new Map<number, { word: string; hint: string; revealed: boolean[]; attempts: number }>();

const tebakkata: CommandDefinition = {
  name: "tebakkata",
  description: "Tebak kata dari petunjuk",
  handler: async (ctx) => {
    const chatId = ctx.chat!.id;
    const arg = commandArgs(ctx).toLowerCase().trim();

    if (!arg) {
      const picked = wordList[Math.floor(Math.random() * wordList.length)]!;
      const revealed = picked.word.split("").map(() => false);
      // Reveal first and last letter
      revealed[0] = true;
      revealed[revealed.length - 1] = true;
      wordGameState.set(chatId, { word: picked.word, hint: picked.hint, revealed, attempts: 0 });

      const display = picked.word.split("").map((c, i) => (revealed[i] ? c.toUpperCase() : "_")).join(" ");
      await ctx.reply(
        `🔤 <b>Tebak Kata!</b>\n\n💡 Petunjuk: <i>${escapeHtml(picked.hint)}</i>\n\n<code>${display}</code>\n\nKetik <code>/tebakkata [jawaban]</code> untuk menebak!`,
        { parse_mode: "HTML" }
      );
      return;
    }

    const game = wordGameState.get(chatId);
    if (!game) {
      await ctx.reply(`Belum ada game aktif. Ketik <code>/tebakkata</code> untuk mulai.`, { parse_mode: "HTML" });
      return;
    }

    game.attempts++;

    if (arg === game.word.toLowerCase()) {
      wordGameState.delete(chatId);
      await ctx.reply(
        `🎉 <b>Benar!</b> Jawabannya memang <b>${game.word.toUpperCase()}</b>!\nSelesai dalam <b>${game.attempts}</b> percobaan.\n\nKetik <code>/tebakkata</code> untuk main lagi!`,
        { parse_mode: "HTML" }
      );
    } else {
      const display = game.word.split("").map((c, i) => (game.revealed[i] ? c.toUpperCase() : "_")).join(" ");
      await ctx.reply(
        `❌ Bukan itu! Coba lagi.\n\n<code>${display}</code>\n💡 ${escapeHtml(game.hint)}\n(percobaan ke-${game.attempts})`,
        { parse_mode: "HTML" }
      );
    }
  },
};

// ─── /poll ────────────────────────────────────────────────────────────────────
const poll: CommandDefinition = {
  name: "poll",
  description: "Buat polling, contoh: /poll Warna favorit? Merah|Biru|Hijau",
  handler: async (ctx) => {
    const args = commandArgs(ctx);
    if (!args || !args.includes("?")) {
      await ctx.reply(
        `Contoh: <code>/poll Warna favorit? Merah|Biru|Hijau</code>\n\nFormat: <code>/poll [pertanyaan]? [opsi1]|[opsi2]|[opsi3]</code>`,
        { parse_mode: "HTML" }
      );
      return;
    }

    const [question, optionsStr] = args.split("?", 2) as [string, string];
    const options = optionsStr.trim().split("|").map((o) => o.trim()).filter(Boolean);

    if (options.length < 2) {
      await ctx.reply("❌ Minimal 2 opsi. Pisahkan dengan tanda <code>|</code>", { parse_mode: "HTML" });
      return;
    }
    if (options.length > 10) {
      await ctx.reply("❌ Maksimal 10 opsi.");
      return;
    }

    await ctx.replyWithPoll(`${question.trim()}?`, options, { is_anonymous: false });
  },
};

// ─── /hitung mundur ───────────────────────────────────────────────────────────
const hitungmundur: CommandDefinition = {
  name: "hitungmundur",
  description: "Hitung mundur ke tanggal, contoh: /hitungmundur 2026-12-31",
  handler: async (ctx) => {
    const arg = commandArgs(ctx);
    if (!arg) {
      await ctx.reply("Contoh: <code>/hitungmundur 2026-12-31</code>", { parse_mode: "HTML" });
      return;
    }

    const target = new Date(arg);
    if (isNaN(target.getTime())) {
      await ctx.reply("❌ Format tanggal tidak valid. Gunakan format <code>YYYY-MM-DD</code>", { parse_mode: "HTML" });
      return;
    }

    const now = new Date();
    const diff = target.getTime() - now.getTime();

    if (diff < 0) {
      await ctx.reply(`⏰ Tanggal <b>${escapeHtml(arg)}</b> sudah lewat ${Math.abs(Math.floor(diff / 86400000))} hari yang lalu.`, { parse_mode: "HTML" });
      return;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);

    await ctx.reply(
      `⏳ <b>Hitung Mundur</b>\n\n📅 Target: <b>${escapeHtml(arg)}</b>\n\n` +
      `🗓 <b>${days}</b> hari\n` +
      `🕐 <b>${hours}</b> jam\n` +
      `⏱ <b>${minutes}</b> menit\n\nlagi!`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /bmi ─────────────────────────────────────────────────────────────────────
const bmi: CommandDefinition = {
  name: "bmi",
  description: "Hitung BMI, contoh: /bmi 70 175 (berat kg, tinggi cm)",
  handler: async (ctx) => {
    const args = commandArgs(ctx).split(/\s+/);
    if (args.length < 2) {
      await ctx.reply("Contoh: <code>/bmi 70 175</code> (berat dalam kg, tinggi dalam cm)", { parse_mode: "HTML" });
      return;
    }

    const weight = parseFloat(args[0]!);
    const height = parseFloat(args[1]!);

    if (isNaN(weight) || isNaN(height) || weight <= 0 || height <= 0) {
      await ctx.reply("❌ Masukkan angka yang valid untuk berat dan tinggi.");
      return;
    }

    const heightM = height / 100;
    const bmiVal = weight / (heightM * heightM);

    let category = "";
    let emoji = "";
    if (bmiVal < 18.5) { category = "Kekurangan berat badan"; emoji = "⚠️"; }
    else if (bmiVal < 25) { category = "Normal (ideal)"; emoji = "✅"; }
    else if (bmiVal < 30) { category = "Kelebihan berat badan"; emoji = "⚠️"; }
    else { category = "Obesitas"; emoji = "🔴"; }

    await ctx.reply(
      `⚖️ <b>Hasil BMI</b>\n\n` +
      `👤 Berat: <b>${weight} kg</b>\n` +
      `📏 Tinggi: <b>${height} cm</b>\n\n` +
      `📊 BMI: <b>${bmiVal.toFixed(1)}</b>\n` +
      `${emoji} Kategori: <b>${category}</b>\n\n` +
      `<i>Referensi: &lt;18.5 Kurus | 18.5–24.9 Normal | 25–29.9 Gemuk | ≥30 Obesitas</i>`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /password ────────────────────────────────────────────────────────────────
const password: CommandDefinition = {
  name: "password",
  description: "Generate password acak, contoh: /password 16",
  handler: async (ctx) => {
    const arg = commandArgs(ctx);
    const length = Math.min(Math.max(parseInt(arg || "16", 10), 6), 64);

    if (isNaN(length)) {
      await ctx.reply("Contoh: <code>/password 16</code>", { parse_mode: "HTML" });
      return;
    }

    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_=+";
    let pwd = "";
    for (let i = 0; i < length; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }

    await ctx.reply(
      `🔐 <b>Password Generated</b>\n\n<code>${escapeHtml(pwd)}</code>\n\n<i>Panjang: ${length} karakter. Jangan bagikan ke siapapun!</i>`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /suhu ────────────────────────────────────────────────────────────────────
const suhu: CommandDefinition = {
  name: "suhu",
  description: "Konversi suhu, contoh: /suhu 100c atau /suhu 212f",
  handler: async (ctx) => {
    const arg = commandArgs(ctx).toLowerCase().trim();
    if (!arg) {
      await ctx.reply(
        "Contoh:\n<code>/suhu 100c</code> → Celsius ke Fahrenheit & Kelvin\n<code>/suhu 212f</code> → Fahrenheit ke Celsius & Kelvin\n<code>/suhu 373k</code> → Kelvin ke Celsius & Fahrenheit",
        { parse_mode: "HTML" }
      );
      return;
    }

    const match = arg.match(/^(-?\d+(?:\.\d+)?)([cfk])$/);
    if (!match) {
      await ctx.reply("❌ Format tidak valid. Contoh: <code>/suhu 100c</code>", { parse_mode: "HTML" });
      return;
    }

    const value = parseFloat(match[1]!);
    const unit = match[2]!;

    let celsius: number, fahrenheit: number, kelvin: number;

    if (unit === "c") {
      celsius = value;
      fahrenheit = (value * 9) / 5 + 32;
      kelvin = value + 273.15;
    } else if (unit === "f") {
      fahrenheit = value;
      celsius = ((value - 32) * 5) / 9;
      kelvin = celsius + 273.15;
    } else {
      kelvin = value;
      celsius = value - 273.15;
      fahrenheit = (celsius * 9) / 5 + 32;
    }

    await ctx.reply(
      `🌡 <b>Konversi Suhu</b>\n\n` +
      `🔵 Celsius: <b>${celsius.toFixed(2)}°C</b>\n` +
      `🔴 Fahrenheit: <b>${fahrenheit.toFixed(2)}°F</b>\n` +
      `🟡 Kelvin: <b>${kelvin.toFixed(2)} K</b>`,
      { parse_mode: "HTML" }
    );
  },
};

// ─── /encode / /decode ────────────────────────────────────────────────────────
const encode: CommandDefinition = {
  name: "encode",
  description: "Encode teks ke Base64, contoh: /encode halo dunia",
  handler: async (ctx) => {
    const text = commandArgs(ctx);
    if (!text) {
      await ctx.reply("Contoh: <code>/encode halo dunia</code>", { parse_mode: "HTML" });
      return;
    }
    const encoded = Buffer.from(text).toString("base64");
    await ctx.reply(
      `🔒 <b>Base64 Encode</b>\n\nInput: <code>${escapeHtml(text)}</code>\nOutput: <code>${escapeHtml(encoded)}</code>`,
      { parse_mode: "HTML" }
    );
  },
};

const decode: CommandDefinition = {
  name: "decode",
  description: "Decode Base64 ke teks, contoh: /decode aGFsbyBkdW5pYQ==",
  handler: async (ctx) => {
    const text = commandArgs(ctx);
    if (!text) {
      await ctx.reply("Contoh: <code>/decode aGFsbyBkdW5pYQ==</code>", { parse_mode: "HTML" });
      return;
    }
    try {
      const decoded = Buffer.from(text, "base64").toString("utf-8");
      await ctx.reply(
        `🔓 <b>Base64 Decode</b>\n\nInput: <code>${escapeHtml(text)}</code>\nOutput: <code>${escapeHtml(decoded)}</code>`,
        { parse_mode: "HTML" }
      );
    } catch {
      await ctx.reply("❌ Input bukan Base64 yang valid.");
    }
  },
};

// ─── /warna ───────────────────────────────────────────────────────────────────
const warna: CommandDefinition = {
  name: "warna",
  description: "Info warna dari kode hex, contoh: /warna #ff5733",
  handler: async (ctx) => {
    const arg = commandArgs(ctx).replace("#", "").trim();
    if (!arg) {
      await ctx.reply("Contoh: <code>/warna #ff5733</code> atau <code>/warna ff5733</code>", { parse_mode: "HTML" });
      return;
    }

    if (!/^[0-9a-fA-F]{6}$/.test(arg)) {
      await ctx.reply("❌ Masukkan kode hex 6 digit yang valid, contoh: <code>ff5733</code>", { parse_mode: "HTML" });
      return;
    }

    const r = parseInt(arg.slice(0, 2), 16);
    const g = parseInt(arg.slice(2, 4), 16);
    const b = parseInt(arg.slice(4, 6), 16);

    // Convert ke HSL
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      else if (max === gn) h = ((bn - rn) / d + 2) / 6;
      else h = ((rn - gn) / d + 4) / 6;
    }

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&bgcolor=${arg}&data=%20`;

    await ctx.replyWithPhoto(qrUrl, {
      caption:
        `🎨 <b>Info Warna #${arg.toUpperCase()}</b>\n\n` +
        `🔴 R: <b>${r}</b>\n` +
        `🟢 G: <b>${g}</b>\n` +
        `🔵 B: <b>${b}</b>\n\n` +
        `HEX: <code>#${arg.toUpperCase()}</code>\n` +
        `RGB: <code>rgb(${r}, ${g}, ${b})</code>\n` +
        `HSL: <code>hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)</code>`,
      parse_mode: "HTML",
    });
  },
};

export const commands: CommandDefinition[] = [
  start, help, ping, id, calc, roll, coinflip,
  joke, quote, fact,
  remind, reminders, cancelreminder,
  info, qr, shorturl, cuaca, kurs, wiki,
  tebakangka, tebakkata, poll,
  hitungmundur, bmi, password, suhu,
  encode, decode, warna,
  // AI commands didaftarkan manual di bot.ts (ai, newchat, history, imagine)
];
