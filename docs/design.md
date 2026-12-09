# Flow — design notes (2026-12-09)

**Why:** a personal TradeZella-style journal for a forex trader (MT5 / cTrader; IC Markets, Fusion Markets; later NinjaTrader, AvaFutures), reachable from phone and laptop.

**Approaches considered:** (1) a private Claude artifact page — no setup, but tied to Claude; (2) GitHub Pages + Supabase — own website and login, ~30 min setup. **Chosen: 2** (user's pick).

**v1 scope:** email login; accounts with per-account currency and a manual rate to SGD (base currency); trade log with pips/R/session auto-calculated, emotions before/after, mistakes, tags, rating, setup + rules checklist, notes, multiple screenshots (upload or paste); dashboard (stat cards, P&L calendar with weekly totals, Flow score radar, equity curve, daily bars); trades list; trade page with live TradingView chart; daily journal; playbook with per-setup stats; reports by pair/session/weekday/hour/setup/emotion/mistake/rating/account/tag; CSV export.

**Later:** MT5 / cTrader import, trade replay, backtesting, AI coach.

**Calls made by the builder:** Vite + React + TypeScript + Tailwind; HashRouter (works on GitHub Pages without server config); original "Flow" branding rather than copying TradeZella's; P&L is entered from the broker statement rather than computed from contract specs; session is derived from the UTC open hour.
