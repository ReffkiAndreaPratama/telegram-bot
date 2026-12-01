import { readDB, writeDB } from "./db.js";

type Msg = { role: "user" | "assistant" | "system"; content: string };
type History = Record<number, Msg[]>;
const MAX = 20;

const SYSTEM = `Kamu adalah AI Assistant pribadi yang sangat cerdas, helpful, dan friendly.
Kamu bisa membantu: coding, menulis, analisis, menjawab pertanyaan, brainstorming, matematika, dan diskusi topik apapun.
Jawab dalam Bahasa Indonesia kecuali user pakai bahasa lain.
Jawaban informatif tapi tidak terlalu panjang. Gunakan emoji secukupnya.`;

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

// ─── Multi LLM Router (semua gratis, no key) ─────────────────────────────────

async function tryFreeLLM(messages: Msg[]): Promise<string> {
  const res = await fetch("https://api.apisfreellm.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer free" },
    body: JSON.stringify({ model: "gpt-4o-mini", messages, max_tokens: 1500 }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryOpenRouter(messages: Msg[]): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "HTTP-Referer": "https://telegram.org",
      "X-Title": "Telegram AI Agent",
    },
    body: JSON.stringify({
      model: "nousresearch/hermes-3-llama-3.1-8b:free",
      messages,
      max_tokens: 1500,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryGroq(messages: Msg[]): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("No Groq key");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: "llama-3.1-8b-instant", messages, max_tokens: 1500 }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
}

async function tryGemini(messages: Msg[]): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("No Gemini key");
  const contents = messages
    .filter(m => m.role !== "system")
    .map(m => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] }));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents }),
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

export async function askAI(userId: number, userMessage: string): Promise<string> {
  const history = getHistory(userId);
  history.push({ role: "user", content: userMessage });
  const messages: Msg[] = [{ role: "system", content: SYSTEM }, ...history.slice(-10)];

  let reply = "";

  // Urutan: Groq (tercepat) → FreeLLM → OpenRouter Hermes → Gemini → Paxsenix
  const providers = [tryGroq, tryFreeLLM, tryOpenRouter, tryGemini, tryPaxsenix];
  const names = ["Groq", "FreeLLM", "OpenRouter", "Gemini", "Paxsenix"];

  for (let i = 0; i < providers.length; i++) {
    try {
      reply = await providers[i]!(messages);
      if (reply) break;
    } catch (e) {
      console.error(`[AI][${names[i]}]`, (e as Error).message);
    }
  }

  if (!reply) reply = "❌ Semua AI tidak tersedia saat ini. Coba lagi nanti.";

  history.push({ role: "assistant", content: reply });
  saveHistory(userId, history);
  return reply;
}
