# MODEL_TIERS.md

Quality tiers per task type, with the evidence for each placement. The tier matrix lives in `lib/tiers.ts` (`MODEL_TIERS`, `tierFor`) and is unit-tested.

## Method

Every model gets ONE **base tier** reflecting how it handles the *hard* tasks — chat, code generation, agentic/multi-step, RAG — and then `tierFor(model, task)` promotes it one step on the two **easier** tasks:

- `classification/extraction` and `summarisation` are one tier easier than chat/code/agentic/rag → **small → mid**, **mid → frontier**, frontier stays frontier.
- Everything else uses the base tier as-is.

Why one step (and not two)? Classification into a closed label set and extractive summarisation are the tasks where small models are documented to be adequate — Anthropic's own model card positions Haiku for "high-volume, latency-sensitive tasks such as classification, extraction, and routing", and Google positions Flash-Lite for "simple data processing". One step is defensible; two would not be. Where the evidence is thin the model is placed **against itself** (the cheaper tier), never flattered.

The user's requirement then maps to a minimum tier:

| Requirement in the form | Minimum tier |
|---|---|
| Must stay frontier | frontier |
| Good enough is fine | mid |
| Cheapest that works | small |

The **routing** lever relaxes the bar by one step for the "easy" share of traffic (must-frontier → mid, good-enough → small, cheapest → small). Shares per task: chat 30% · classification 60% · summarisation 40% · code 20% · RAG 30% · agentic 10% — each line's report states which share applied and why (`TASK_TYPE_INFO` in `lib/tiers.ts`).

## Backbone source

**LMArena Text Arena**, snapshot dated **2026-11-22** (≈9.2M votes, 427 models), read on 2026-12-15:
- Overall: https://arena.ai/leaderboard/chat/text
- Coding: https://arena.ai/leaderboard/chat/text/coding

Top of the snapshot (overall): Gemini 4 Carbon 1527 · Gemini 4 Argon 1520 (deprecated 2026-12-15, routed to Carbon) · Gemini 4 Neon 1512 · Claude Opus 5.5 1507 · Claude Fable 5 1504 · Claude Opus 4.6 1503 · Claude Fable 5.2 1502 · … · Gemini 3.8 Flash 1498 · … · DeepSeek-V4-Pro 1458 · DeepSeek-V4-Flash 1436.
Coding: Gemini 4 Carbon 1567 · Gemini 4 Neon 1558 · Claude Fable 5 1551 · Claude Opus 5.5 1547 · GPT-6 Astra 1548 · GPT-6.1 Sol 1544 · GPT-6.1 Terra 1541 · MiMo-V2.6-Pro 1539 · … · GLM-5.3-Flash 1527 · DeepSeek-V4-Flash 1484 · Granite 4.1 8B 1354.

Arena is a preference leaderboard, not a capability oracle. I use it as the **tier boundary** (top ~15 ≈ frontier; 1440–1500 ≈ mid; below/absent ≈ small) and use **provider documentation** where a model has no isolated arena row. That is the "judgment" column below.

## Placement table

| Model (provider) | Base tier | Arena evidence (2026-11-22) | Source | Judgment used |
|---|---|---|---|---|
| GPT-6.3 Astra (OpenAI) | **frontier** | GPT-6 Astra 1548 coding (#7); flagship price point | arena coding + OpenAI pricing page | Assumed 6.3 ≥ 6 Astra |
| GPT-6.2 Sol (OpenAI) | **frontier** | GPT-6.1 Sol 1544 coding (#12) | arena coding | 6.2 ≥ 6.1 by version; 4× cheaper than Astra but still frontier-class |
| GPT-6.1 Terra (OpenAI) | **mid** | GPT-6.1 Terra 1541 coding (#14) | arena coding | Arena says near-frontier, but at $1/$5 it is OpenAI's value tier; placed mid to be conservative — a team on Terra is *not* told it's frontier |
| GPT-6 Luna (OpenAI) | **small** | no isolated row | OpenAI pricing page ($0.10/$0.50, smallest model) | Positioned by price/product tier |
| Claude Fable 5.2 (Anthropic) | **frontier** | Fable 5 1551 coding (#4); Fable 5.2 1502 overall (#8) | arena overall + coding | Assumed 5.2 ≥ 5 by version |
| Claude Opus 5.5 (Anthropic) | **frontier** | 1507 overall (#5), 1547 coding (#9) | arena overall + coding | — |
| Claude Sonnet 5.5 (Anthropic) | **frontier** | no isolated arena row for 5.5 | Anthropic pricing page: "best combination of speed and intelligence" | **Judgment call.** Sonnet-class has historically scored within a few points of Opus on coding; placed frontier rather than mid because downgrading a Sonnet user to a "mid" recommendation with no evidence would be worse than leaving them |
| Claude Haiku 5.5 (Anthropic) | **small** | no isolated row | Anthropic pricing page positions Haiku for "classification, extraction, and routing" | Documented positioning |
| Gemini 4 Carbon (Google) | **frontier** | **#1 overall 1527, #1 coding 1567** | arena overall + coding | — |
| Gemini 4 Neon (Google) | **frontier** | #3 overall 1512, #2 coding 1558 | arena overall + coding | — |
| Gemini 3.8 Flash (Google) | **mid** | #11 overall 1498 (29 pts below #1) | arena overall | Strong mid — top-15 but clearly below the frontier cluster; ✓ good-enough bar, ✗ must-frontier |
| Gemini 3.5 Flash-Lite (Google) | **small** | not in top lists | Google pricing page: "cost-efficient … simple data processing" | Documented positioning |
| Mistral Large 4 (Mistral) | **mid** | **no Mistral model in the arena top-15** (text or coding) | arena overall | **Judgment call.** Mistral's own flagship, but without arena evidence I will not call it frontier. $0.70/$2.10 is priced like a mid-tier |
| Mistral Small 4 (Mistral) | **small** | no row | Mistral pricing FAQ recommends Small for "cost-sensitive projects" | Documented positioning |
| Ministral 3 3B (Mistral) | **small** | no row | $0.10/$0.10, 3B edge model | By size/price |
| DeepSeek V4 Pro (DeepSeek) | **mid** | 1458 overall (#7 text arena — on the Pareto "on the frontier" list at #7) | arena overall | 69 points below #1 → mid, not frontier, despite the "Pro" name and a 1M context |
| DeepSeek Flash V4.1 (DeepSeek) | **small** | DeepSeek-V4-Flash 1436 overall, 1484 coding | arena overall + coding | Cheapest credible generalist |
| Muse Spark Open 816B (Together) | **mid** | Muse Spark 1.2/1.3 at 1493–1498 (#12–#15 overall) | arena overall | **Judgment call:** near-frontier on chat (the arena number would allow frontier), but as an open-weight the code/agentic evidence is thinner; placed mid to be conservative on code/agentic, promoted to frontier for classification/summarisation like all mids |
| Muse Glimmer 30B (Together) | **mid** | no independent task-by-task comparison verified | [Together model documentation](https://www.together.ai/models/muse-glimmer) | Provisional judgment based on positioning; evaluate quality for your own workloads |
| Inkling 2 Small (Together) | **small** | no row | $0.30/$1.00, smallest on Together's page | Positioned by price/size |
| Qwen3.8 Flash (Together) | **small** | no row | $0.15/$0.47 Flash-class | Positioned by price/size |

## Where the judgment is weakest (stated honestly)

1. **Claude Sonnet 5.5 as frontier** — no arena row. If it were mid, the "good-enough" bar would let a Sonnet user be downgraded to a mid model, which is the one recommendation I'd rather not make without evidence. Conservative in the user's favour.
2. **Mistral Large 4 as mid** — no arena row for Mistral at all. Users on Large 4 who say "good enough is fine" may see a downgrade recommendation (e.g. to another mid/small model) that real evals might not support; the report states the tier reason next to the option so the user can judge.
3. **GPT-6.1 Terra as mid** even though arena scores it 1541 (top-15) — placement is conservative (we do not recommend *upgrading* to it under must-frontier; we're saying it doesn't meet frontier).
4. **Muse Spark Open as mid** — arena chat score is near-frontier-qualifying (1498) but I don't have coding/agentic arena rows for it.

## Replacing judgment with your own evals

The tier matrix assigns one base enum per model in `lib/tiers.ts` (`base`). If you have evals on your own traffic, change `base` there and re-run `npm run test` — nothing else in the engine hardcodes tiers.
