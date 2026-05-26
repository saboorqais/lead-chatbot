# AI Sales Representative

A low-cost AI sales assistant showcase that chats with website visitors, qualifies leads, scores intent, summarizes conversations, and prepares CRM-ready records.

## What It Demonstrates

- Real-time sales conversations with Groq LLMs
- Local demo fallback when no API key is configured
- Lead qualification, scoring, and next-best-action logic
- Meeting booking prompts for high-intent visitors
- CRM-style lead capture with optional Supabase persistence
- Multi-language signal detection
- Human handoff recommendations
- Clean, responsive Next.js UI for portfolio or client demos

## Tech Stack

- Next.js App Router
- GroqCloud via `groq-sdk`
- Supabase lead storage, ready for pgvector expansion
- Tailwind CSS pipeline with custom production CSS
- TypeScript
- Docker deployment

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

The app works without API keys by using a deterministic local sales engine. Add keys when you want live LLM responses and persisted lead records.

## Environment

Create `.env.local` from `.env.example`:

```bash
GROQ_API_KEY=your_groq_key
GROQ_MODEL=llama-3.1-8b-instant
PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
MEETING_BOOKING_URL=https://calendly.com/your-name/demo
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Supabase Table

Run `supabase/schema.sql` in your Supabase SQL editor. The API route writes to `sales_leads` with the anon key when Supabase credentials are present.

The schema enables Row Level Security and creates an insert-only anonymous policy. Do not add an anonymous `select` policy unless you intentionally want public lead reads.

## Low-Cost Build Strategy

Start with the local qualification rules plus Groq's small fast model for live chat. Store leads in Supabase, use a webhook for HubSpot/Salesforce later, and add pgvector only when you have product docs or FAQs worth retrieving.

## Deployment

```bash
docker build -t ai-sales-rep .
docker run -p 3000:3000 --env-file .env.local ai-sales-rep
```

For the cheapest hosted path, deploy to Vercel first, then move to a small Docker host only if you need more control.
