import { readDB, writeDB } from "./db.js";

type Msg = { role: "user" | "assistant" | "system"; content: string };
type History = Record<number, Msg[]>;
const MAX = 20;

const SYSTEM = `Kamu adalah AI Assistant pribadi yang cerdas, helpful, dan friendly.
Kamu bisa membantu: coding, menulis, analisis, menjawab pertanyaan, brainstorming, dan diskusi.
Jawab dalam Bahasa Indonesia kecuali user pakai bahasa lain.
Jawaban informatif tapi tidak terlalu panjang. Gunakan emoji secukupnya.`;

export function getHistory(userId: number): Msg[] {
  const db = readDB<History>("tele_ai_history.json", {});
  return db[userId] ?? [];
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

// ─── Multi-LLM Router ─────────────────────────────────────────────────────────
async function tryFreeLLM(messages: Msg[]): Promise<string> {
  const res = await fetch("https://api.apisfreellm.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer free" },
    body: JSON.stringify({ model: "gpt-4o-mini", messages, max_tokens: 1024 }),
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
      max_tokens: 1024,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0].message.content;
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

  const messages: Msg[] = [
    { role: "system", content: SYSTEM },
    ...history.slice(-10),
  ];

  let reply = "";

  // 1. FreeLLM (no key)
  try { reply = await tryFreeLLM(messages); }
  catch (e) {
    console.error("[FreeLLM]", (e as Error).message);
    // 2. OpenRouter Hermes 3 8B
    try { reply = await tryOpenRouter(messages); }
    catch (e2) {
      console.error("[OpenRouter]", (e2 as Error).message);
      // 3. Paxsenix
      try { reply = await tryPaxsenix(messages); }
      catch (e3) {
        console.error("[Paxsenix]", (e3 as Error).message);
        reply = "❌ AI tidak tersedia saat ini. Coba lagi nanti.";
      }
    }
  }

  history.push({ role: "assistant", content: reply });
  saveHistory(userId, history);
  return reply;
}
