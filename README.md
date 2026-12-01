# Bot Telegram Serba Guna

Bot Telegram ringan untuk hal-hal kecil sehari-hari. Dibuat dengan [grammY](https://grammy.dev) + TypeScript, memakai long polling (tanpa webhook/domain).

## Fitur

| Perintah | Contoh | Fungsi |
| --- | --- | --- |
| `/start` | `/start` | Sambutan + tombol cepat (Bantuan, Ping, ID) |
| `/help` | `/help` | Daftar semua perintah |
| `/ping` | `/ping` | Ukur latensi round-trip ke Telegram |
| `/id` | `/id` | Lihat chat ID, user ID, tipe chat, thread ID |
| `/calc` | `/calc (12 + 8) * 3` | Kalkulator aman (tanpa `eval`) |
| `/roll` | `/roll 2d6` | Lempar dadu, mendukung `NdM` |
| `/coinflip` | `/coinflip` | Angka atau gambar |
| `/remind` | `/remind 10m minum air` | Pengingat (`30s`, `10m`, `2h`, `1d`, `1h30m`) |
| `/reminders` | `/reminders` | Daftar pengingat aktif di chat |
| `/cancelreminder` | `/cancelreminder 1` | Batalkan pengingat |
| `/info` | `/info` | Uptime, memori, versi Node, statistik |
| `/joke` | `/joke` | Lelucon acak |

Kalkulator mendukung `+ - * / % ^`, tanda kurung, dan angka desimal. Pembagian dengan nol dan input aneh ditolak dengan pesan yang jelas.

## Setup

1. Buka [@BotFather](https://t.me/BotFather), kirim `/newbot`, tentukan nama dan username.
2. Salin token yang diberikan.
3. Install dependency dan siapkan environment:

   ```bash
   npm install
   cp .env.example .env
   ```

4. Edit `.env`:

   ```env
   BOT_TOKEN=123456789:AAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

5. Jalankan:

   ```bash
   npm run dev
   ```

6. Kirim `/start` ke bot. Kalau bot di grup dan perintah tidak terbaca, cek **Group Privacy** di BotFather (`/setprivacy`).

## Environment

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `BOT_TOKEN` | Ya | Token dari BotFather |
| `ADMIN_IDS` | Tidak | Daftar user ID admin, dipisahkan koma (disiapkan untuk fitur admin) |
| `TZ` | Tidak | Timezone untuk tampilan tanggal, default `Asia/Jakarta` |

## Script

```bash
npm run dev        # jalankan dengan auto-reload (tsx watch)
npm run typecheck  # cek tipe tanpa build
npm run build      # compile ke dist/
npm start          # jalankan hasil build
```

## Menambah perintah

Semua perintah ada di `src/commands.ts`. Tambahkan satu objek ke array `commands`:

```ts
const halo: CommandDefinition = {
  name: "halo",
  description: "Sapa balik",
  handler: async (ctx) => {
    await ctx.reply(`Halo, ${ctx.from?.first_name ?? "kawan"}!`);
  },
};

// lalu masukkan `halo` ke array commands di bagian bawah file
```

`description` otomatis dipakai untuk menu perintah Telegram (`setMyCommands`) dan halaman `/help`.

Untuk perintah dengan argumen, gunakan helper `commandArgs(ctx)` yang sudah menangani tipe `ctx.match` dari grammY.

## Struktur

```text
src/
├── index.ts          # login, set menu, graceful shutdown
├── bot.ts            # registrasi command + callback tombol + error handler
├── commands.ts       # definisi semua perintah
├── config.ts         # baca & validasi .env
└── utils/
    ├── dice.ts       # parser NdM
    ├── duration.ts   # parser & formatter durasi
    ├── format.ts     # escape HTML, truncate, nama tampilan
    └── math.ts       # recursive-descent parser kalkulator
```

## Catatan & batasan

- Reminder disimpan di **`data/reminders.json`** (ditulis atomik). Saat bot restart, reminder aktif dijadwalkan ulang; yang sudah lewat ≤1 jam dikirim sekali, yang lebih lama dibuang. Path bisa diubah dengan `REMINDERS_FILE`.
- Long polling hanya cocok untuk **satu instance** bot dengan token yang sama. Jangan jalankan dua proses sekaligus.
- Durasi reminder dibatasi 7 hari agar aman terhadap batas `setTimeout` Node.js.
- Bot tidak membaca semua pesan grup; hanya perintah. Di chat pribadi, perintah tak dikenal akan dijawab petunjuk.
- Tidak ada dependency database atau API eksternal, jadi ringan dan mudah di-deploy.

## Produksi

```bash
npm ci
npm run build
npm start
```

Contoh dengan pm2:

```bash
npm i -g pm2
pm2 start dist/index.js --name bot-tele
pm2 save
```

Atau buat service systemd dengan `WorkingDirectory` ke folder ini dan `ExecStart=/usr/bin/node dist/index.js`.
