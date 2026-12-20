# Security review

Scope: targeted, non-destructive checks of the Downshift API routes, email link handling, response headers, production Supabase RLS configuration and production npm dependencies. Local tests used synthetic data and did not call the LLM provider or send emails. This is not an independent penetration test, exhaustive security audit, or guarantee of security.

## Findings and changes

1. **Request body limits:** Previously the routes parsed an entire JSON body before checking field lengths. The intake, lead and report endpoints now read at most 32 KiB and reject larger bodies, including requests without a Content-Length header. In a local production build, malformed JSON returned 400 and oversized JSON returned 413 on all three routes.
2. **Email-link origin:** The email link previously used the incoming request URL's origin. It now uses the configured `NEXT_PUBLIC_SITE_URL`; in production it requires an HTTPS URL and fails closed for email delivery if absent or invalid. Email HTML also escapes link attribute values. Unit tests cover a hostile incoming origin and invalid settings. Verify a real email after deployment.
3. **Exposed credential:** A GitHub token was shared in conversation. The account owner should revoke it in GitHub and replace it if needed, without posting the replacement in chat. No claim is made about whether it was used by anyone else.

## Checks performed

- Production Supabase inspection: row-level security is enabled on reports, leads, shared rate-limit and LLM budget tables; no public RLS policies were present at inspection. This is not a full privileges or service-key security review.
- Public production response included HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy. No Content-Security-Policy header was observed; adding and testing a restrictive policy remains recommended.
- Local intake rate-limit spot check: ten invalid requests received 400 and the next received 429. This validates a local in-memory path only, not production distributed abuse resistance. Previous limited production database guard concurrency checks are described in TESTS.md.
- `npm audit --omit=dev`: zero known production dependency advisories were returned at the time of the check. It does not establish that dependencies have no vulnerabilities, and development dependencies were excluded.
- Local CI and production build passed, including the new request-security tests.

## Remaining risks

- The global $5 reservation tracks estimated costs; actual provider-side charges and a hard spend limit remain unverified. Confirm the provider's billing controls and balance.
- IP-based rate limits rely on the production proxy's trusted header handling and do not prevent distributed abuse or an attacker using many IP addresses. Separate rate-limit record retention and stronger anti-automation controls remain open.
- Reports are intentionally public to anyone who has the link, and user-entered workload names could themselves contain sensitive information. Do not enter secrets or personal information in shared workload fields.
- The complete deployed email flow, permissions, cache behavior, third-party services, browser security, and resilience to high traffic have not been fully tested. No load testing or disruption of production was performed.
