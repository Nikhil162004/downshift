# Metrics

## North Star: qualified reports reviewed and saved or shared per week

Count a report once if it shows at least $1,000 in estimated monthly savings, is viewed through the breakdown, and is either saved by email or opened through its public link by another visitor. This is a proposed metric, not an existing measurement. It ties product usefulness to potential Meterline pipeline while recognising that engineers may use a cost calculator only a few times a year. Daily active users would reward repeat visits for their own sake.

A savings threshold is a qualification signal, not proof of a sale or actual realised savings. A result based on inaccurate inputs or an unacceptable model downgrade should not count as validated value merely because the number is large.

## Three input metrics

1. **Visit to report:** percentage of landing-page visitors who generate a report. Initial hypothesis: 20%. This exposes friction before any lead capture.
2. **Report to save or share:** percentage of generated reports followed by an email save or a share link opened by another visitor. Initial hypothesis: 25% combined; deduplicate people who do both.
3. **AI intake success:** percentage of optional extraction attempts that return valid, reviewable fields. Initial hypothesis: 90%. Also track manual completion separately: a successful manual report is valuable, not a failed AI user.

## What to instrument first

With appropriate privacy notices and minimal retention, record anonymous events for landing view, analysis start, extraction success or fallback, review confirmation, report creation, report breakdown viewed, email save, and share-link open. Attribute events to broad traffic sources without storing workload descriptions or email addresses in analytics. Count distinct visitors carefully and disclose that the second-person share test is only an approximation. No complete event pipeline is implemented yet.

Track estimated provider expenditure and provider-side usage independently; the app's reservation ledger is not a billing invoice or a guaranteed provider-side cap. Monitor failed report saves and emails as reliability guardrails, and review the distribution of estimated savings for implausibly large outcomes.

## Change-direction threshold

If fewer than 10% of visitors create a report for three consecutive weeks with a meaningful sample, investigate comprehension and form friction before adding acquisition channels. If more than half of reviewed reports contain no actionable change, interview those users and reconsider the positioning rather than inventing savings. These thresholds are hypotheses to revisit after real usage data exists.
