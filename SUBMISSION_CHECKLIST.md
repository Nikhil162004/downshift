# Submission checklist

This file tracks work that requires real accounts, independent evidence, or the candidate's own participation. Do not mark a step complete until it has actually happened.

## Current deployment notes

- Public site and GitHub repository are live; a sample report was saved and viewed.
- NaraRouter GLM 5.3 Flash Free returned a valid live intake response. Free eligibility, pricing and overage behavior may change; keep the prepaid balance at zero and validate safeguards before relying on them.
- Brevo is deployed with a verified free-email sender. Brevo accepted a production test and the user confirmed receipt in their other Gmail inbox. Independent-recipient delivery is still unverified; free-email sender rewriting and spam placement remain possible.
- Latest local CI: 61 tests pass, with lint and type-check passing; production build passes. Verify the remote GitHub Actions run separately.
- A captioned, silent draft demo was recorded outside the repository. Review it and upload a final video; it has not been submitted.

## Before enabling AI or deploying

- [x] Create a dedicated Supabase project. Apply the entire `supabase/schema.sql` in its SQL editor. Verify the service role can call both RPCs, while anon/authenticated roles cannot access the tables or functions.
- [ ] In a **separate test project**, run concurrent requests against `reserve_llm_budget`: verify that approved reservations cannot sum above the configured cap, and repeat across multiple app instances. Test database outage and verify AI calls are refused.
- [ ] Ensure the hosting proxy strips user-supplied forwarding headers and inserts a trustworthy client IP. Test spoofed IP headers. Arrange cleanup/retention for rate-limit records.
- [ ] Configure an actual LLM provider and set `LLM_INPUT_USD_PER_M` / `LLM_OUTPUT_USD_PER_M` conservatively, including applicable fees and rate multipliers. Validate the provider's token and billing behavior. Set a provider-side billing cap as an independent safeguard. The application's global $5 reservation is not a substitute for validating the provider's billing.
- [ ] Verify delivery through Brevo to an independent recipient and confirm its report link resolves. Current Gmail sender is verified but its domain is not authenticated. Do not put secrets in the repository.
- [ ] Check every price and benchmark against current official sources. This pass corrected three Anthropic cache rates; it was not a complete catalog audit.

## Deploy and verify

- [x] Push this repository to your public GitHub account and import it into Vercel (or another permitted host).
- [ ] Set server-side environment variables from `.env.example`, run the SQL schema, and set `NEXT_PUBLIC_SITE_URL` to the actual HTTPS URL. Do not set `ALLOW_LOCAL_PREVIEW` in production.
- [ ] Test manual entry, AI intake, fallback, report creation, lead capture, email delivery, sharing and the OG card on the deployed URL. Verify public reports contain no email or company details. Confirm links continue working after a server restart.
- [x] Run Lighthouse mobile on the deployed homepage and save results: performance 98, accessibility 95, best practices 100 (one run; reports in `audits/`). Scores can vary by run and device.
- [ ] Add the deployed URL and demo video URL to `README.md`; replace remaining placeholders.

## Candidate participation

- [ ] Conduct three genuine 10–15 minute customer conversations. Record the real initials, role, stage/spend, at least three direct quotes per person, surprise, and product change in `CUSTOMER_CONVERSATIONS.md`. Do not invent interviews or quotes.
- [ ] Record a 2–3 minute demo: landing page → describe a workload → review inferred fields → report and savings waterfall → share link and OG card → lead email → explain limitations. Upload it and add its link to the README.
- [ ] Review and correct the personal work log and retrospective so they accurately reflect your own work. Do not backdate or manufacture commits. The existing history does not meet the requirement for commits across five distinct calendar days.
- [ ] Submit one Google Form response with the public GitHub URL and deployed URL after verifying all requirements.
