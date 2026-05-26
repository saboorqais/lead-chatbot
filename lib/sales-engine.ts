export type ChatRole = "assistant" | "user" | "system";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type LeadProfile = {
  name?: string;
  email?: string;
  company?: string;
  businessType?: string;
  teamSize?: string;
  intent?: string;
  timeline?: string;
  budget?: string;
  language?: string;
};

export type LeadScore = {
  score: number;
  status: "New" | "Qualified" | "Hot" | "Needs nurture";
  reasons: string[];
  nextAction: string;
  profile: LeadProfile;
  missing: string[];
};

const positiveSignals = [
  "book",
  "demo",
  "meeting",
  "pricing",
  "price",
  "crm",
  "calendar",
  "today",
  "this week",
  "urgent",
  "lead",
  "sales"
];

export function extractLeadProfile(messages: ChatMessage[]): LeadProfile {
  const transcript = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join("\n");
  const email = transcript.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const company = extractCompany(transcript);
  const name = extractName(transcript, email);
  const businessType = inferBusinessType(transcript);
  const teamSize = transcript.match(/(?:team|agents|reps|people|users)\D{0,12}(\d{1,5})/i)?.[1];
  const budget = transcript.match(/\$[0-9,]+|(?:budget|spend)\D{0,16}([0-9,]+)(?:\s?(?:usd|pkr|dollars|rupees))?/i)?.[0];
  const timeline = transcript.match(/today|tomorrow|this week|next week|this month|quarter|q[1-4]/i)?.[0];

  return {
    name,
    email,
    company,
    businessType,
    teamSize,
    budget,
    timeline,
    intent: inferIntent(transcript),
    language: inferLanguage(transcript)
  };
}

export function scoreLead(messages: ChatMessage[], profile = extractLeadProfile(messages)): LeadScore {
  const transcript = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content.toLowerCase())
    .join(" ");
  let score = 25;
  const reasons: string[] = [];

  for (const signal of positiveSignals) {
    if (transcript.includes(signal)) {
      score += 6;
    }
  }

  if (profile.email) {
    score += 14;
    reasons.push("Contact email captured");
  }
  if (profile.company) {
    score += 10;
    reasons.push(`Company captured: ${profile.company}`);
  }
  if (profile.businessType) {
    score += 8;
    reasons.push(`Business type: ${profile.businessType}`);
  }
  if (profile.teamSize) {
    score += 10;
    reasons.push("Team size mentioned");
  }
  if (profile.timeline) {
    score += 12;
    reasons.push(`Buying timeline: ${profile.timeline}`);
  }
  if (profile.budget) {
    score += 12;
    reasons.push("Budget signal present");
  }

  const normalized = Math.min(score, 100);
  const missing = getMissingFields(profile);

  if (normalized >= 80) {
    return {
      score: normalized,
      status: "Hot",
      reasons,
      nextAction: "Offer two meeting slots and sync the lead to CRM.",
      profile,
      missing
    };
  }

  if (normalized >= 60) {
    return {
      score: normalized,
      status: "Qualified",
      reasons,
      nextAction: "Ask one more qualifying question, then route to sales.",
      profile,
      missing
    };
  }

  if (normalized >= 40) {
    return {
      score: normalized,
      status: "Needs nurture",
      reasons,
      nextAction: "Send a short use-case email and keep the conversation open.",
      profile,
      missing
    };
  }

  return {
    score: normalized,
    status: "New",
    reasons,
    nextAction: "Learn the visitor's goal, company, and timeline.",
    profile,
    missing
  };
}

export function fallbackSalesReply(messages: ChatMessage[]): string {
  const latest = messages.at(-1)?.content.toLowerCase() ?? "";
  const profile = extractLeadProfile(messages);
  const leadScore = scoreLead(messages, profile);

  if (latest.includes("price") || latest.includes("pricing") || latest.includes("cost")) {
    return "For a low-cost launch, I would start with Groq's fast hosted models, Supabase for CRM-style storage, and a simple meeting link. Most small teams can prove value before adding heavier automation. Roughly how many monthly website conversations do you expect?";
  }

  if (latest.includes("book") || latest.includes("demo") || latest.includes("meeting")) {
    return "Absolutely. I can qualify the lead, summarize the conversation, and hand them to a scheduler. I have Tuesday 10:00 AM or Thursday 2:30 PM available in the demo flow. Which works better?";
  }

  if (latest.includes("crm") || latest.includes("salesforce") || latest.includes("hubspot")) {
    return "Yes. The practical approach is to store the lead in Supabase first, then sync to HubSpot, Salesforce, or a webhook once the lead reaches your qualification threshold. Which CRM are you using today?";
  }

  if (latest.includes("language") || latest.includes("spanish") || latest.includes("urdu")) {
    return "Multi-language support is built into the conversation layer. The assistant can detect the visitor's language, continue in that language, and still write the CRM summary in English for your team.";
  }

  if (leadScore.score >= 70) {
    return "You look like a strong fit. I have enough context to recommend a short discovery call: we can review your traffic, CRM, qualification rules, and meeting workflow. Should I hold a 15-minute slot for this week?";
  }

  return "I can help with that. To point you in the right direction, what kind of business is this for, how many leads do you handle each month, and are you trying to book meetings, answer product questions, or qualify inbound traffic?";
}

export function summarizeConversation(messages: ChatMessage[]): string {
  const profile = extractLeadProfile(messages);
  const leadScore = scoreLead(messages, profile);
  const userMessages = messages.filter((message) => message.role === "user").map((message) => message.content);

  return [
    `Lead status: ${leadScore.status} (${leadScore.score}/100).`,
    profile.name ? `Contact: ${profile.name}.` : "Contact: not captured.",
    profile.company ? `Company: ${profile.company}.` : "Company: not captured.",
    profile.businessType ? `Business type: ${profile.businessType}.` : "Business type: not captured.",
    profile.email ? `Email: ${profile.email}.` : "Email: not captured.",
    profile.timeline ? `Timeline: ${profile.timeline}.` : "Timeline: not captured.",
    `Visitor need: ${profile.intent ?? userMessages.at(-1) ?? "not captured"}.`,
    `Recommended next action: ${leadScore.nextAction}`
  ].join(" ");
}

function extractCompany(transcript: string): string | undefined {
  const patterns = [
    /(?:our\s+)?company\s+(?:is\s+called|called|name\s+is|is)\s+([A-Z][A-Za-z0-9 &.'-]{1,48})/i,
    /(?:business|agency|startup|brand)\s+(?:is\s+called|called|name\s+is|is)\s+([A-Z][A-Za-z0-9 &.'-]{1,48})/i,
    /\b(?:at|from|for)\s+([A-Z][A-Za-z0-9 &.'-]{1,48})(?:\.|,|\s+and|\s+we|\s+that|\s*$)/,
    /\b([A-Z][A-Za-z0-9&.'-]{2,32})\s+(?:is\s+)?(?:our\s+)?(?:company|agency|business)\b/i
  ];

  for (const pattern of patterns) {
    const match = transcript.match(pattern)?.[1];
    if (match) return cleanEntity(match);
  }

  const emailDomain = transcript.match(/[A-Z0-9._%+-]+@([A-Z0-9.-]+)\.[A-Z]{2,}/i)?.[1];
  if (emailDomain && !["gmail", "yahoo", "outlook", "hotmail", "icloud"].includes(emailDomain.toLowerCase())) {
    return cleanEntity(emailDomain.split(".")[0]);
  }

  return undefined;
}

function extractName(transcript: string, email?: string): string | undefined {
  const explicitName = transcript.match(/\b(?:i am|i'm|my name is|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i)?.[1];
  if (explicitName) return cleanEntity(explicitName);

  const emailName = email?.split("@")[0]?.split(/[._-]/)?.filter(Boolean)?.join(" ");
  if (!emailName || emailName.length < 3) return undefined;

  return emailName.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function inferBusinessType(transcript: string): string | undefined {
  const lower = transcript.toLowerCase();
  if (/\b(ad|add|ads|advertising|marketing|media)\s+(agency|aggency)\b/.test(lower)) return "Advertising agency";
  if (/\bagency\b/.test(lower)) return "Agency";
  if (/\bsaas\b/.test(lower)) return "B2B SaaS";
  if (/\becommerce|e-commerce|shopify\b/.test(lower)) return "E-commerce";
  if (/\breal estate\b/.test(lower)) return "Real estate";
  return undefined;
}

function getMissingFields(profile: LeadProfile): string[] {
  const missing: string[] = [];
  if (!profile.company) missing.push("company");
  if (!profile.email) missing.push("email");
  if (!profile.timeline) missing.push("timeline");
  if (!profile.intent) missing.push("intent");
  if (!profile.teamSize && !profile.budget) missing.push("volume or budget");
  return missing;
}

function cleanEntity(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/[.;,]\s*(?:my\s+)?(?:email|e-mail|contact)\b.*$/i, "")
    .replace(/\s+(?:and|but|because|that|who|where|with|we|i|my\s+email|email)\b.*$/i, "")
    .replace(/\s+[A-Z0-9._%+-]+\s*$/i, "")
    .replace(/[.,;:!?]+$/g, "")
    .trim();
}

function inferIntent(transcript: string): string | undefined {
  const lower = transcript.toLowerCase();
  if (lower.includes("book") || lower.includes("demo") || lower.includes("meeting")) return "Book more qualified meetings";
  if (lower.includes("support") || lower.includes("question")) return "Automate visitor questions";
  if (lower.includes("crm")) return "Sync leads into CRM";
  if (lower.includes("sales")) return "Improve inbound sales conversion";
  return undefined;
}

function inferLanguage(transcript: string): string {
  if (/[\u0600-\u06FF]/.test(transcript)) return "Urdu/Arabic script";
  if (/\b(hola|gracias|precio|reunion)\b/i.test(transcript)) return "Spanish";
  return "English";
}
