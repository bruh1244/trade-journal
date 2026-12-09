# Flow — trading journal

A private forex trading journal: P&L calendar, stats, screenshots, emotions, mistakes, playbook and reports.

- **Live site:** https://bruh1244.github.io/trade-journal/
- **Hosting:** GitHub Pages. Every push to `main` rebuilds and publishes the site (`.github/workflows/deploy.yml`).
- **Data:** Supabase (Postgres + Storage). Schema and privacy rules are in `supabase/schema.sql`.
  The keys in `.env` are the public "publishable" keys; row level security keeps each user's data private.

## Run it on your own computer (optional)

```bash
npm install
npm run dev
```

## Where things are

| Page | File |
| --- | --- |
| Dashboard, P&L calendar | `src/pages/Dashboard.tsx`, `src/components/PnlCalendar.tsx` |
| Add / edit trade form | `src/components/TradeForm.tsx` |
| Trade page | `src/pages/TradeDetail.tsx` |
| Trades list, Daily journal, Playbook, Reports, Settings | `src/pages/*.tsx` |
| Stats maths (win rate, profit factor, pips, R…) | `src/lib/calc.ts` |
