# GTM.md

## The exact target user

**The founding engineer or head of engineering at a 10–60 person, seed-to-Series-A B2B SaaS company that shipped an LLM feature 6–18 months ago and now has an API bill that shows up in the board deck.** Not "AI startups" — companies *using* AI as a feature: support automation, document extraction, copilots inside vertical SaaS. The person is not an ML specialist; they inherited the OpenAI key, picked GPT-4-class at launch, and have never revisited it. Budget sign-off is theirs or the CTO's. They feel the bill personally because it comes out of the runway they're trying to extend.

Secondary: fractional CTOs / dev consultants who run the same audit for several clients.

## The moment they need this tool

The invoice. Specifically: a month where the LLM line jumped 30%+ because usage grew, the CFO or CEO asks *"why is this growing faster than revenue?"*, and there is no good answer. They open the pricing page, see 40 models and per-token prices, and think "I don't have a day to figure this out." What they search: "reduce OpenAI API costs", "gpt-4o cheaper alternative same quality", "OpenAI batch API discount", "prompt caching savings calculator", "LLM cost optimization". The tool must look like the first genuinely useful result, not a lead-gen quiz.

## Where they spend time online

- **Hacker News** (Show HN + comments on model-launch threads; the audience *is* this person)
- **r/LocalLLaMA and r/ExperiencedDevs** — price-per-token threads every week
- **Discords:** AI Engineer, LangChain/LlamaIndex, a handful of founder Discords (YC, Ramp-style communities)
- **Newsletters they read:** Latent Space, The Pragmatic Engineer, Ben's Bites, TLDR AI, Simon Willison's blog
- **X lists:** @swyx, @simonw, the AI-engineering list (people who quote-tweet pricing tables)
- **Algolia/HN "Who is hiring AI" threads** and the AI Engineer World's Fair Slack

## First 100 users in 30 days, no paid budget

1. **Days 1–3 — seed with the people already arguing about this.** Reply usefully (not spam) in the 3–4 live HN/Reddit threads about API pricing, with the sample report link for the brief's own example ("we ran the support-bot-on-a-frontier-model example: $1,450 → $37/mo"). The report URL *is* the ad.
2. **Day 4 — Show HN: "Downshift — find out what your LLM bill should be, free, no login."** Launch 8–10am ET Tuesday. The HN crowd will attack the tier placements; MODEL_TIERS.md with linked sources is the armour. Target: top-10 front page → ~3–5k visitors.
3. **Days 5–12 — newsletter + X.** Pitch a 150-word blurb to TLDR AI and Ben's Bites (they run free tools monthly); post a thread on X with the generated OG card as the hook. DM 10 AI-eng personalities a *personalised* report on a workload they publicly described.
4. **Days 13–24 — go where the buyers already congregate.** Offer a free "cost audit" clinic in AI Engineer / founder Discords (an hour of answers + report links). Write one genuinely useful teardown: "We priced 20 models on a 40k-chat support bot — here's the table" — publish on dev.to + HN as a text post.
5. **Days 25–30 — convert sharers into distribution.** Every report has a public link and OG card (the growth loop). Add "built with Downshift" on the embedded OG. Follow up with everyone who saved a high-savings report: that list becomes Meterline's call pipeline, which is the actual business.

Funnel arithmetic: HN front page → ~4,000 visits → ~25–30% run a report → ~1,100 reports → ~15% leave email → ~165 emails → ~100 "users" is hit around the newsletter drop even if HN underperforms (250 visits/day organic from the SEO pages: "LLM cost calculator", "gpt-6 pricing per 1M tokens").

## One distribution channel only Meterline could use

**The routing gateway's own invoice.** Meterline bills committed-capacity customers monthly — every invoice & usage email can carry a line: *"You're on track to spend $X this month. Here's what the same workload would cost on a cheaper qualifying model → [Downshift report, pre-filled from the gateway's actual model mix]."* Nobody else can generate a *real* report from real metered traffic. For gateway customers the tool stops being a calculator and becomes a monthly savings statement — the retention loop for Meterline's core product and the top of the funnel for new committed contracts at the same time.

## What good week-1 numbers look like

- **1,500+ unique visitors**, **300+ reports generated** (≥ 20% visit→report), **60+ emails saved** on reports, ≥ 15% of reports shared (any public link opened by a second person).
- **5+ calls booked** from reports showing > $1,000/mo savings (the band that gets the Meterline callout).
- **HN front page for ≥ 6 hours**; ≥ 40 comments (even critical ones — the tier debates are free distribution).
- **≥ 3 inbound "can you do this for our stack?"** messages — the signal that the *problem* is felt, not just the tool being cute.
- Guardrail numbers: intake fallback rate < 10% (LLM extraction working), median report→email drop-off < 70% (email ask isn't too early), 0 abuse incidents (rate limits hold).
