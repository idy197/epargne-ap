# Product

<!-- impeccable:product-schema 1 -->

_Inferred from the user's brief (3 Dec 2026); no interview round. Facts marked (inferred) are assumptions._

## Platform

web (installable PWA, opened from the phone home screen in standalone mode)

## Stack

delegated: static HTML/CSS/JS, no build step, localStorage, service worker for offline. Chosen so it can be hosted free on GitHub Pages and run without a server.

## Users

One person: a French student (UI in French) running a personal no-spend challenge from 7 Dec 2026 to 7 Feb 2027. Uses it on their phone, quickly, right after money arrives or after a Wise expense.

## Product Purpose

Log every incoming amount (source, account, date), watch the BNP balance grow untouched for two months, log the rare Wise expenses, and get saving and investing guidance. Success = a clear final figure "saved in two months" and staying on track day to day.

## Positioning

A challenge log, not a budgeting app: two accounts with opposite rules. BNP is sealed (only Basic-Fit 34,99 €/month leaves), Wise is the allowed-but-watched pocket (Vinted sales, some investments).

## Operating Context

- BNP: receives the student salary; one fixed monthly debit Basic-Fit 34,99 €.
- Wise: Vinted sale proceeds and investment returns; pays occasional real needs.
- Challenge window: 7 Dec 2026 to 7 Feb 2027 (62 days).

## Capabilities and Constraints

- Entries: incoming money (amount, source, account, date, note); Wise expenses (amount, reason, date).
- Starting balances per account; Basic-Fit auto-counted on BNP.
- Advice: educational saving tips and French investing basics (Livret A, LDDS, PEA, ETF, assurance-vie). Not personalised financial advice.
- Data stays on the device; export/import backup (inferred need).

## Product Principles

1. Logging takes under 10 seconds.
2. The BNP "untouched" streak is the hero of the whole app.
3. Every figure is honest: no projections presented as facts.
4. Works offline, no account, no tracking.
