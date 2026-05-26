import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractLeadProfile } from "@/lib/sales-engine";

const leadSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().optional(),
  company: z.string().optional(),
  score: z.number().min(0).max(100),
  status: z.string(),
  summary: z.string(),
  transcript: z.array(z.object({ role: z.string(), content: z.string() }))
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = leadSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid lead payload" }, { status: 400 });
  }

  const supabaseUrl = process.env.PUBLIC_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({
      ok: true,
      mode: "demo",
      message: "Lead captured locally. Add Supabase anon credentials to persist CRM records."
    });
  }

  const profile = extractLeadProfile(
    parsed.data.transcript.map((message) => ({
      role: message.role === "assistant" || message.role === "system" ? message.role : "user",
      content: message.content
    }))
  );

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  const { error } = await supabase.from("sales_leads").insert({
    name: parsed.data.name ?? profile.name,
    email: parsed.data.email ?? profile.email,
    company: parsed.data.company ?? profile.company,
    business_type: profile.businessType,
    score: parsed.data.score,
    status: parsed.data.status,
    summary: parsed.data.summary,
    transcript: parsed.data.transcript
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, mode: "supabase" });
}
