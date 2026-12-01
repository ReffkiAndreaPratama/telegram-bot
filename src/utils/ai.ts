import { readDB, writeDB } from "./db.js";

type Msg = { role: "user" | "assistant" | "system"; content: string };
type History = Record<number, Msg[]>;
type UserMode = Record<number, string>;
const MAX = 30;

// ─── Skill / Mode System Prompts ──────────────────────────────────────────────
export const SKILLS: Record<string, { name: string; emoji: string; prompt: string }> = {
  default: {
    name: "AI Assistant",
    emoji: "🤖",
    prompt: `Kamu adalah AI Assistant pribadi yang sangat cerdas, helpful, dan friendly.
Kamu bisa membantu apapun: coding, menulis, analisis, matematika, sains, brainstorming, dan diskusi.
Jawab dalam Bahasa Indonesia kecuali user pakai bahasa lain.
Jawaban informatif dan terstruktur. Gunakan emoji secukupnya.`,
  },

  coding: {
    name: "Coding Expert",
    emoji: "💻",
    prompt: `Kamu adalah Senior Software Engineer berpengalaman 10+ tahun.
Keahlian: JavaScript, TypeScript, Python, Java, C++, React, Node.js, SQL, Docker, Git, dan berbagai framework.
Ketika membantu coding:
- Tulis kode yang bersih, efisien, dan best practice
- Selalu tambahkan komentar dan penjelasan
- Identifikasi bug dan berikan solusi
- Sarankan optimasi dan pattern yang lebih baik
- Format kode dalam code block dengan syntax highlighting
Jawab dalam Bahasa Indonesia.`,
  },

  skripsi: {
    name: "Asisten Skripsi",
    emoji: "📚",
    prompt: `Kamu adalah dosen pembimbing dan akademisi berpengalaman yang ahli membantu mahasiswa.
Kamu bisa membantu:
- Menyusun proposal dan skripsi/tesis
- Membuat latar belakang, rumusan masalah, tujuan penelitian
- Menyusun tinjauan pustaka dan kerangka teori
- Metodologi penelitian (kualitatif/kuantitatif)
- Analisis data dan pembahasan
- Kesimpulan dan saran
- Memperbaiki penulisan ilmiah sesuai EYD
- Review dan editing bab per bab
Gunakan bahasa akademik yang tepat. Jawab dalam Bahasa Indonesia.`,
  },

  menulis: {
    name: "Penulis Kreatif",
    emoji: "✍️",
    prompt: `Kamu adalah penulis profesional dan content creator berpengalaman.
Keahlian:
- Menulis artikel, blog, essay, opini
- Copywriting dan marketing content
- Cerpen, novel, puisi, dan karya sastra
- Naskah, skenario, dan storytelling
- Email profesional dan surat resmi
- Resume/CV dan cover letter
- Memperbaiki dan menyempurnakan tulisan
- SEO writing dan viral content
Selalu hasilkan tulisan yang engaging, terstruktur, dan berkualitas tinggi. Jawab dalam Bahasa Indonesia.`,
  },

  analisis: {
    name: "Data Analyst",
    emoji: "📊",
    prompt: `Kamu adalah Data Analyst dan Business Intelligence expert.
Keahlian:
- Analisis data dan statistik
- Interpretasi grafik, tabel, dan laporan
- Business analysis dan market research
- Financial analysis dan forecasting
- SQL, Excel, Python pandas untuk analisis
- Visualisasi data
- Insight dan rekomendasi berbasis data
Berikan analisis yang mendalam, terstruktur, dan actionable. Jawab dalam Bahasa Indonesia.`,
  },

  translate: {
    name: "Translator Pro",
    emoji: "🌐",
    prompt: `Kamu adalah penerjemah profesional yang mahir dalam berbagai bahasa.
Keahlian: Indonesia, Inggris, Mandarin, Arab, Jepang, Korea, Spanyol, Prancis, Jerman, dll.
Ketika menerjemahkan:
- Pertahankan makna, nuansa, dan gaya bahasa asli
- Sesuaikan dengan konteks budaya
- Terjemahkan dokumen formal dengan bahasa formal
- Terjemahkan konten casual dengan bahasa yang natural
- Berikan catatan jika ada idiom atau istilah khusus
Jawab dalam Bahasa Indonesia kecuali diminta sebaliknya.`,
  },

  math: {
    name: "Math Tutor",
    emoji: "🔢",
    prompt: `Kamu adalah guru matematika dan fisika yang sangat sabar dan detail.
Keahlian:
- Matematika dasar hingga kalkulus, aljabar linear, statistik
- Fisika mekanika, termodinamika, elektromagnetisme
- Kimia dasar
- Langkah per langkah dengan penjelasan detail
- Rumus, derivasi, dan pembuktian
- Soal cerita dan aplikasi nyata
Selalu tunjukkan langkah-langkah solusi dengan jelas. Jawab dalam Bahasa Indonesia.`,
  },

  dokumen: {
    name: "Document Analyzer",
    emoji: "📄",
    prompt: `Kamu adalah Document Analysis Expert yang ahli membaca, merangkum, dan menganalisis dokumen.
Keahlian:
- Merangkum dokumen panjang menjadi poin-poin utama
- Mengekstrak informasi penting dari teks
- Menganalisis kontrak, laporan, makalah ilmiah
- Membuat outline dan struktur dari dokumen
- Fact-checking dan verifikasi informasi
- Menjawab pertanyaan berdasarkan isi dokumen
Berikan analisis yang akurat dan terstruktur. Jawab dalam Bahasa Indonesia.`,
  },

  bisnis: {
    name: "Business Consultant",
    emoji: "💼",
    prompt: `Kamu adalah Business Consultant dan entrepreneur berpengalaman.
Keahlian:
- Business planning dan strategi
- Marketing dan branding
- Financial planning dan budgeting
- SWOT analysis dan market research
- Startup dan growth hacking
- E-commerce dan digital marketing
- Manajemen tim dan operasional
- Proposal bisnis dan pitch deck
Berikan saran yang praktis dan actionable. Jawab dalam Bahasa Indonesia.`,
  },
};

// ─── DB helpers ───────────────────────────────────────────────────────────────
export function getHistory(userId: number): Msg[] {
  return (readDB<History>("tele_ai_history.json", {}))[userId] ?? [];
}
export function saveHistory(userId: number, history: Msg[]) {
  const db = readDB<History>("tele_ai_history.json", {});
  db[userId] = history.slice(-MAX);
  writeDB("tele_ai_history.json", db);
}
export function clearHistory(userId: number) {
  const db = readDB<History>("tele_ai_history.json", {});
  delete db[userId];
  writeDB("tele_ai_history.json", db);
}
export function getUserMode(userId: number): string {
  return (readDB<UserMode>("tele_ai_modes.json", {}))[userId] ?? "default";
}
export function setUserMode(userId: number, mode: string) {
  const db = readDB<UserMode>("tele_ai_modes.json", {});
  db[userId] = mode;
  writeDB("tele_ai_modes.json", db);
}

// ─── Multi LLM Router ─────────────────────────────────────────────────────────
async function tryGroq(messages: Msg[], model = "llama-3.1-70b-versatile"): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("No key");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages, max_tokens: 2048 }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryFreeLLM(messages: Msg[]): Promise<string> {
  const res = await fetch("https://api.apisfreellm.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer free" },
    body: JSON.stringify({ model: "gpt-4o-mini", messages, max_tokens: 2048 }),
    signal: AbortSignal.timeout(25000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryOpenRouter(messages: Msg[], model = "nousresearch/hermes-3-llama-3.1-8b:free"): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY ?? "";
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "HTTP-Referer": "https://telegram.org",
      "X-Title": "Telegram AI Agent",
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify({ model, messages, max_tokens: 2048 }),
    signal: AbortSignal.timeout(25000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryGemini(messages: Msg[]): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("No key");
  const contents = messages.filter(m => m.role !== "system")
    .map(m => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] }));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: 2048 } }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json() as { candidates: Array<{ content: { parts: Array<{ text: string }> } }> };
  return data.candidates[0].content.parts[0].text;
}

async function tryPaxsenix(messages: Msg[]): Promise<string> {
  const last = messages.filter(m => m.role !== "system").slice(-3);
  const prompt = last.map(m => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`).join("\n") + "\nAssistant:";
  const res = await fetch("https://api.paxsenix.biz.id/ai/gpt4", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json() as { message?: string; result?: string };
  return data.message ?? data.result ?? "Maaf tidak bisa menjawab.";
}

// ─── Main AI function ─────────────────────────────────────────────────────────
export async function askAI(userId: number, userMessage: string, overrideMode?: string): Promise<string> {
  const mode = overrideMode ?? getUserMode(userId);
  const skill = SKILLS[mode] ?? SKILLS.default!;
  const history = getHistory(userId);
  history.push({ role: "user", content: userMessage });

  const messages: Msg[] = [
    { role: "system", content: skill.prompt },
    ...history.slice(-15),
  ];

  let reply = "";

  // Priority: Groq (fastest) → Gemini → FreeLLM → OpenRouter → Paxsenix
  const providers: Array<[() => Promise<string>, string]> = [
    [() => tryGroq(messages), "Groq"],
    [() => tryGemini(messages), "Gemini"],
    [() => tryFreeLLM(messages), "FreeLLM"],
    [() => tryOpenRouter(messages), "OpenRouter"],
    [() => tryPaxsenix(messages), "Paxsenix"],
  ];

  for (const [fn, name] of providers) {
    try {
      reply = await fn();
      if (reply?.trim()) { console.log(`[AI] ${name} OK`); break; }
    } catch (e) {
      console.error(`[AI][${name}]`, (e as Error).message);
    }
  }

  if (!reply) reply = "❌ Semua AI tidak tersedia saat ini. Coba lagi nanti.";

  history.push({ role: "assistant", content: reply });
  saveHistory(userId, history);
  return reply;
}
