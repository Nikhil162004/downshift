# LANDING_COPY.md

The copy actually shipped on `/` and `/analyze` (and mirrored in the metadata).

## Hero

**Headline (7 words):**
> Find out what your LLM bill *should* be.

**Subheadline (22 words):**
> Most teams send every request to a frontier model and never check. Describe your workload in plain English — get a defensible savings report in seconds.

**Primary CTA:**
> Analyze my spend — free →

(Secondary: "See a sample report" → `/r/demo`, for people who want proof before typing.)

**Supporting line under the CTA:**
> 21 models across 6 providers · prices checked 2026-12-15 · all math shown step by step

## Social proof block

> **Mocked — not real testimonials.** Replace with real quotes from CUSTOMER_CONVERSATIONS.md before launch.

- **"We were on a frontier model for ticket tagging. Downshift found a small model + batch that did the same job for 9% of the cost — $1,180/mo gone."** — *Mocked: "Priya S.", CTO, 22-person support SaaS, ~$3k/mo LLM spend*
- **"The step-by-step waterfall is the part I trust. I could check every number against the pricing page in ten minutes."** — *Mocked: "Marcus T.", Founding engineer, seed-stage dev-tools startup*
- **"It told me my setup was already lean. That's the first cost tool that didn't try to sell me a fix I didn't need."** — *Mocked: "Dana K.", Head of Engineering, 40-person B2B SaaS, ~$400/mo LLM spend*

(Believable because two of the three are *unflattering* to the tool's sales motion — the honest "you're fine" outcome is the trust signal. The numbers must match the demo report's real output: $1,450 → $37/mo on the brief's example.)

## FAQ (5 questions — as shipped in `app/page.tsx`)

**Is my data stored?**
Your workload lines are saved only when you create a shareable report link or enter your email. Email, company, role and spend band are never on the public page — they live in a separate leads table. Without saving, everything stays in your browser.

**How accurate is this?**
The arithmetic is exact against published list prices — every rate is cited with a URL and the date checked (15 Dec 2026). Savings depend on assumptions: the quality tiers come from arena rankings and the routing split is a stated per-task default you can read on the report.

**Where does the AI come in?**
One place only: turning your plain-English description into structured form fields, which you review and edit before anything is calculated. The cost engine itself is ordinary deterministic code — no LLM touches the math.

**Do I need to switch providers?**
No. Every recommendation can be applied within your current provider, and you keep the final choice — the report shows you the options ranked by monthly cost at your token shape.

**What is Meterline?**
Meterline sells committed-use LLM capacity at a discount and runs a routing gateway. This tool is free; if your savings are large, a 20% committed-capacity discount is applied on top, which is how Meterline gets involved.

## Outcome copy on the report page (band-dependent)

| Band | Headline | Subhead |
|---|---|---|
| High (≥ $1,000/mo) | "You can cut $X/month — $Y/year" | "Meterline's committed capacity adds a flat 20% on top. At this spend, a 20-minute call is worth $Z/year of committed-capacity savings alone." |
| Normal | "You can save $X/month — $Y/year" | "Small changes — model choice, caching and batch pricing — add up. Apply them in the order shown." |
| Efficient (< $50/mo) | "Your setup is already lean — we found only $X/month" | "No invented savings: below $50/month there's little to win, so we'll just tell you when prices drop for your stack." |

## Email capture (shown only after results)

- **Normal band:** "Keep this report" — *"Enter your email and we'll send you the report link. Optional details help us tailor what we send — nothing is required beyond the email."* CTA: **Email me the report link**
- **High band:** "Save this report — and talk to Meterline about the 20%" — *"Enter your email to save the report and get the link. At this savings level, Meterline will follow up to show you how committed capacity captures more of it."* CTA: **Save report & book a call**
- Microcopy under both: *"Public link hides your email and company — always."*

## Page title / meta description

- Title: `Downshift — find out what your LLM bill should be`
- Description: `Free LLM cost calculator: see which cheaper models meet your quality bar, what prompt caching and batch pricing would save, and your total monthly savings. No login.`
