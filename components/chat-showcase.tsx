"use client";

import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Languages,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  UsersRound
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type ChatMessage = {
  role: "assistant" | "user" | "system";
  content: string;
};

type LeadResponse = {
  reply: string;
  provider: string;
  summary: string;
  cache?: "hit" | "miss";
  lead: {
    score: number;
    status: string;
    reasons: string[];
    nextAction: string;
    profile?: {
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
    missing?: string[];
  };
};

const starterMessages: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "Hi, I am Ava, your AI sales representative. Tell me what you sell and I will qualify the visitor, answer questions, and help book the next meeting."
  }
];

const quickPrompts = [
  "We run a B2B SaaS and need more demos from website traffic.",
  "Can you connect leads to HubSpot and book meetings?",
  "What would this cost for 500 monthly chats?",
  "Hola, necesito soporte en espanol para mis clientes."
];

const features = [
  { icon: MessageSquareText, label: "Real-time qualification", value: "Groq-powered chat" },
  { icon: CalendarClock, label: "Meeting workflow", value: "Demo-slot capture" },
  { icon: UsersRound, label: "CRM sync", value: "Supabase first, CRM next" },
  { icon: BarChart3, label: "Visitor analytics", value: "Lead score and summary" },
  { icon: Languages, label: "Multi-language", value: "Detect and continue" },
  { icon: ShieldCheck, label: "Human handoff", value: "Escalate hot leads" }
];

export function ChatShowcase() {
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [lead, setLead] = useState<LeadResponse["lead"]>({
    score: 31,
    status: "New",
    reasons: ["Visitor opened the sales assistant"],
    nextAction: "Learn the visitor's goal, company, and timeline."
  });
  const [summary, setSummary] = useState("Waiting for the visitor's first business signal.");
  const [provider, setProvider] = useState("local-demo");
  const [cacheState, setCacheState] = useState<"hit" | "miss">("miss");
  const [captureState, setCaptureState] = useState("Ready");

  const progressStyle = useMemo(() => ({ width: `${lead.score}%` }), [lead.score]);

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || isLoading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages })
      });
      const data = (await response.json()) as LeadResponse;
      setMessages([...nextMessages, { role: "assistant", content: data.reply }]);
      setLead(data.lead);
      setSummary(data.summary);
      setProvider(data.provider);
      setCacheState(data.cache ?? "miss");
    } catch {
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content:
            "I hit a demo connection issue, but the workflow is still intact: capture intent, score the lead, summarize the call, then send it to CRM or a human rep."
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function captureLead() {
    setCaptureState("Saving");
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        score: lead.score,
        status: lead.status,
        summary,
        transcript: messages
      })
    });
    const data = await response.json();
    setCaptureState(data.mode === "supabase" ? "Synced" : "Demo saved");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <main className="app-shell">
      <section className="hero-band">
        <div className="hero-copy">
          <div className="eyebrow">
            <Sparkles size={16} />
            Low-cost AI sales rep showcase
          </div>
          <h1>AI Sales Representative</h1>
          <p>
            A website chatbot that qualifies visitors, answers product questions, books meetings,
            and creates clean CRM-ready lead summaries.
          </p>
          <div className="hero-actions">
            <a href="#demo" className="primary-link">
              Try live demo <ArrowRight size={18} />
            </a>
            <span className="stack-note">Next.js + Groq + Supabase + Tailwind-ready CSS</span>
          </div>
        </div>

        <div className="signal-panel" aria-label="Sales assistant outcome metrics">
          <div>
            <span className="metric-label">Lead Score</span>
            <strong>{lead.score}</strong>
          </div>
          <div>
            <span className="metric-label">Status</span>
            <strong>{lead.status}</strong>
          </div>
          <div>
            <span className="metric-label">Provider</span>
            <strong>{provider}</strong>
          </div>
          <div>
            <span className="metric-label">Cost Guard</span>
            <strong>{cacheState === "hit" ? "Cached" : "Live"}</strong>
          </div>
        </div>
      </section>

      <section className="feature-grid" aria-label="Capabilities">
        {features.map((feature) => (
          <div className="feature-card" key={feature.label}>
            <feature.icon size={22} />
            <div>
              <strong>{feature.label}</strong>
              <span>{feature.value}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="workspace" id="demo">
        <div className="chat-column">
          <div className="section-heading">
            <span>Visitor conversation</span>
            <strong>Live qualification flow</strong>
          </div>

          <div className="chat-window" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`message ${message.role}`} key={`${message.role}-${index}`}>
                <span>{message.role === "assistant" ? "Ava" : "Visitor"}</span>
                <p>{message.content}</p>
              </div>
            ))}
            {isLoading ? (
              <div className="message assistant">
                <span>Ava</span>
                <p>Thinking through the next best sales question...</p>
              </div>
            ) : null}
          </div>

          <div className="quick-prompts">
            {quickPrompts.map((prompt) => (
              <button type="button" key={prompt} onClick={() => void sendMessage(prompt)}>
                {prompt}
              </button>
            ))}
          </div>

          <form className="composer" onSubmit={onSubmit}>
            <input
              aria-label="Message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about pricing, CRM sync, meeting booking, or language support..."
            />
            <button type="submit" aria-label="Send message" disabled={isLoading}>
              <Send size={18} />
            </button>
          </form>
        </div>

        <aside className="ops-column">
          <div className="ops-panel">
            <div className="section-heading">
              <span>Lead intelligence</span>
              <strong>{lead.status}</strong>
            </div>
            <div className="score-track">
              <div style={progressStyle} />
            </div>
            <div className="profile-grid" aria-label="Captured lead profile">
              <div>
                <span>Company</span>
                <strong>{lead.profile?.company ?? "Needed"}</strong>
              </div>
              <div>
                <span>Business</span>
                <strong>{lead.profile?.businessType ?? "Needed"}</strong>
              </div>
              <div>
                <span>Contact</span>
                <strong>{lead.profile?.name ?? "Needed"}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{lead.profile?.email ?? "Needed"}</strong>
              </div>
            </div>
            <p className="summary">{summary}</p>
            <ul className="reason-list">
              {lead.reasons.length ? (
                lead.reasons.map((reason) => (
                  <li key={reason}>
                    <CheckCircle2 size={16} />
                    {reason}
                  </li>
                ))
              ) : (
                <li>
                  <CheckCircle2 size={16} />
                  More qualification details needed
                </li>
              )}
            </ul>
            {lead.missing?.length ? (
              <div className="missing-line">Missing: {lead.missing.join(", ")}</div>
            ) : (
              <div className="complete-line">Profile is sales-ready</div>
            )}
          </div>

          <div className="ops-panel">
            <div className="section-heading">
              <span>Automation</span>
              <strong>Next best action</strong>
            </div>
            <p className="summary">{lead.nextAction}</p>
            <button className="capture-button" type="button" onClick={() => void captureLead()}>
              {captureState}
            </button>
          </div>

          <div className="cost-panel">
            <strong>Low-cost architecture</strong>
            <span>Groq for fast inference, Supabase for leads and pgvector, simple webhook CRM sync, and Docker for cheap deployment.</span>
          </div>
        </aside>
      </section>
    </main>
  );
}
