import Groq from "groq-sdk";
import type { ChatCompletionMessageParam } from "groq-sdk/resources/chat/completions";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fallbackSalesReply, scoreLead, summarizeConversation } from "@/lib/sales-engine";

const requestSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(["assistant", "user", "system"]),
      content: z.string().min(1)
    })
  )
});

type CachedChatResponse = {
  reply: string;
  lead: ReturnType<typeof scoreLead>;
  summary: string;
  provider: string;
  cache: "hit" | "miss";
};

const CACHE_TTL_MS = 1000 * 60 * 20;
const RATE_WINDOW_MS = 1000 * 60;
const RATE_LIMIT = 12;
const responseCache = new Map<string, { expiresAt: number; data: CachedChatResponse }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chat payload" }, { status: 400 });
  }

  const messages = parsed.data.messages;
  const lead = scoreLead(messages);
  const summary = summarizeConversation(messages);
  const cacheKey = getCacheKey(messages);
  const cached = responseCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ ...cached.data, cache: "hit" });
  }

  cleanupExpiredCache();

  if (!process.env.GROQ_API_KEY) {
    const data: CachedChatResponse = {
      reply: fallbackSalesReply(messages),
      lead,
      summary,
      provider: "local-demo",
      cache: "miss"
    };
    responseCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data });
    return NextResponse.json(data);
  }

  const rateState = checkRateLimit(request);
  if (!rateState.allowed) {
    const data: CachedChatResponse = {
      reply:
        "I am pacing live AI calls to control cost. I can still qualify this lead locally: please share company, email, timeline, monthly lead volume, and preferred meeting time.",
      lead,
      summary,
      provider: "rate-limited-local",
      cache: "miss"
    };
    return NextResponse.json(data, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(rateState.retryAfterMs / 1000)) }
    });
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const completion = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",
    temperature: 0.35,
    max_tokens: 280,
    messages: [
      {
        role: "system",
        content:
          [
            "You are Ava, an AI sales representative for Alfabolt, an advertising agency.",
            "Alfabolt helps businesses capture leads from their website or platform and book qualified meetings automatically.",
            "Be concise, helpful, and conversion-oriented. Ask one qualifying question at a time.",
            "Prioritize collecting company, contact email, monthly lead volume, campaign goal, timeline, budget range, and preferred meeting slot.",
            "When intent is strong, offer to book a meeting and use the configured meeting workflow.",
            "Do not invent that an email invite was sent unless the tool or UI confirms a lead was captured."
          ].join(" ")
      },
      ...(messages.map((message) => ({
        role: message.role,
        content: message.content
      })) as ChatCompletionMessageParam[])
    ]
  });

  const data: CachedChatResponse = {
    reply: completion.choices[0]?.message?.content ?? fallbackSalesReply(messages),
    lead,
    summary,
    provider: "groq",
    cache: "miss"
  };
  responseCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data });
  return NextResponse.json(data);
}

function getCacheKey(messages: Array<{ role: string; content: string }>): string {
  const normalized = messages
    .filter((message) => message.role !== "system")
    .map((message) => `${message.role}:${message.content.trim().replace(/\s+/g, " ").toLowerCase()}`)
    .join("\n");

  return createHash("sha256").update(normalized).digest("hex");
}

function checkRateLimit(request: Request): { allowed: true; retryAfterMs: 0 } | { allowed: false; retryAfterMs: number } {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwardedFor || request.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (bucket.count >= RATE_LIMIT) {
    return { allowed: false, retryAfterMs: bucket.resetAt - now };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

function cleanupExpiredCache() {
  const now = Date.now();
  for (const [key, value] of responseCache.entries()) {
    if (value.expiresAt <= now) responseCache.delete(key);
  }
}
