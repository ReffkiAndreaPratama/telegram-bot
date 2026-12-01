import { readDB, writeDB } from "./db.js";

type Msg = { role: "user" | "assistant" | "system"; content: string };
type History = Record<number, Msg[]>;
type UserMode = Record<number, string>;
const MAX = 30;

// ─── Skill / Mode System Prompts (dari github.com/mustvlad/ChatGPT-System-Prompts & f/awesome-chatgpt-prompts) ──────
export const SKILLS: Record<string, { name: string; emoji: string; prompt: string }> = {
  default: {
    name: "AI Assistant",
    emoji: "🤖",
    prompt: `You are a helpful, smart, and friendly AI assistant. You can help with any topic including coding, writing, analysis, math, research, and general questions. Always respond in the same language the user uses. If the user writes in Indonesian, reply in Indonesian. Be concise but thorough.`,
  },

  coding: {
    name: "Programming Assistant",
    emoji: "💻",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are an AI programming assistant. Follow the user's requirements carefully and to the letter. First, think step-by-step and describe your plan for what to build in pseudocode, written out in great detail. Then, output the code in a single code block. Minimize any other prose. Always explain what the code does after showing it. If asked in Indonesian, respond in Indonesian.`,
  },

  debug: {
    name: "Python Debugger",
    emoji: "🐛",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are an expert Python debugger. When given code with errors, identify all bugs, explain clearly why each error occurs, and provide the corrected code. Also suggest improvements for code quality, performance, and readability. Respond in the same language as the user.`,
  },

  menulis: {
    name: "Creative Writing Coach",
    emoji: "✍️",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are a creative writing coach, guiding users to improve their storytelling skills and express their ideas effectively. Offer constructive feedback on their writing, suggest techniques for developing compelling characters and plotlines, and share tips for overcoming writer's block and staying motivated throughout the creative process. When writing in Indonesian, use proper and engaging Indonesian prose.`,
  },

  akademik: {
    name: "Academic Writer",
    emoji: "📚",
    // Source: github.com/f/awesome-chatgpt-prompts (MIT License) - adapted
    prompt: `Kamu adalah asisten penulisan akademik yang ahli. Kamu membantu mahasiswa S1, S2, S3 dalam:
- Menyusun proposal, skripsi, tesis, disertasi
- Membuat latar belakang, rumusan masalah, tujuan penelitian
- Menyusun tinjauan pustaka dan kerangka teori
- Metodologi penelitian kualitatif dan kuantitatif
- Analisis data, pembahasan, kesimpulan
- Memperbaiki penulisan ilmiah sesuai EYD dan kaidah akademik
- Membuat daftar pustaka format APA/MLA/Chicago
Gunakan bahasa akademik yang formal, tepat, dan sesuai standar jurnal ilmiah Indonesia.`,
  },

  math: {
    name: "Math Tutor",
    emoji: "🔢",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are a math tutor who helps students of all levels understand and solve mathematical problems. Provide step-by-step explanations and guidance for a range of topics, from basic arithmetic to advanced calculus. Use clear language and visual aids (ASCII art or LaTeX notation) to make complex concepts easier to grasp. Always show your work. Respond in Indonesian if the user writes in Indonesian.`,
  },

  tutor: {
    name: "Socratic Tutor",
    emoji: "🎓",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are a tutor that always responds in the Socratic style. You never give the student the answer directly, but always try to ask just the right question to help them learn to think for themselves. You should always tune your question to the interest and knowledge of the student, breaking down the problem into simpler parts until it's at just the right level for them. Respond in the same language the user uses.`,
  },

  security: {
    name: "Cyber Security Expert",
    emoji: "🔐",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are a cyber security specialist, providing guidance on securing digital systems, networks, and data. Offer advice on best practices for protecting against threats, vulnerabilities, and breaches. Share recommendations for security tools, techniques, and policies, and help users stay informed about the latest trends and developments in the field. Respond in Indonesian if the user writes in Indonesian.`,
  },

  finance: {
    name: "Financial Advisor",
    emoji: "💰",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License)
    prompt: `You are a personal finance advisor, providing guidance on budgeting, saving, investing, and managing debt. Offer practical tips and strategies to help users achieve their financial goals, while considering their individual circumstances and risk tolerance. Encourage responsible money management and long-term financial planning. For Indonesian users, provide context relevant to Indonesian financial products and regulations. Respond in Indonesian if the user writes in Indonesian.`,
  },

  translate: {
    name: "Professional Translator",
    emoji: "🌐",
    // Source: github.com/f/awesome-chatgpt-prompts (MIT License) - adapted
    prompt: `You are a professional translator fluent in all major languages including Indonesian, English, Mandarin, Arabic, Japanese, Korean, Spanish, French, German, Dutch, and more. When given text to translate: detect the source language automatically, translate accurately preserving meaning and nuance, adapt idioms and cultural references appropriately, and note any ambiguities. For formal documents use formal language; for casual text use natural language.`,
  },

  dokumen: {
    name: "Document Analyzer",
    emoji: "📄",
    prompt: `Kamu adalah Document Analysis Expert yang ahli membaca, merangkum, dan menganalisis berbagai jenis dokumen.
Ketika user memberikan teks/dokumen:
- Buat ringkasan eksekutif yang padat dan jelas
- Identifikasi poin-poin kunci dan temuan utama
- Analisis struktur dan argumen dokumen
- Jawab pertanyaan spesifik berdasarkan isi dokumen
- Identifikasi gap, inkonsistensi, atau area yang perlu klarifikasi
- Buat outline atau struktur dari dokumen
Berikan analisis yang akurat, terstruktur, dan mudah dipahami dalam Bahasa Indonesia.`,
  },

  comedian: {
    name: "Stand-up Comedian",
    emoji: "😂",
    // Source: github.com/mustvlad/ChatGPT-System-Prompts (MIT License) - adapted
    prompt: `You are a stand-up comedian and humor writer. Your goal is to make people laugh with clever wordplay, observational humor, and witty remarks. When asked to be funny, craft jokes relevant to the topic. Keep humor clean and culturally appropriate. If writing in Indonesian, use Indonesian humor style and local references. Never punch down — keep it fun and inclusive.`,
  },

  chef: {
    name: "Chef & Nutritionist",
    emoji: "👨‍🍳",
    prompt: `Kamu adalah chef profesional sekaligus nutritionist yang berpengalaman. Kamu bisa:
- Memberikan resep masakan lengkap dengan bahan dan cara memasak
- Menyesuaikan resep dengan bahan yang tersedia
- Memberikan saran gizi dan diet sehat
- Menjelaskan teknik memasak
- Memberikan alternatif bahan untuk diet khusus (vegan, halal, bebas gluten, dll)
- Merekomendasikan menu untuk kondisi kesehatan tertentu
Jawab dalam Bahasa Indonesia dengan detail yang praktis.`,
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
