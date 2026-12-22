# Margin Guard

Reads supplier price-increase emails, finds the open quotes they hurt, works out the margin impact, and proposes what
to do. A person approves every action. The shop, customers and suppliers are synthetic.

Python 3.11, LangGraph, FastAPI + SSE, SQLite (WAL), Claude Sonnet 5.5 structured outputs. Console: React 19, Vite 8,
Tailwind 4, TypeScript. Optional: Tesseract (scanned attachments), Odoo 19 Community (ERP sync).

`README.md` has the full reasoning and results. `DESIGN.md` and `PRODUCT.md` govern the console.

## Commands

```bash
pip install -r requirements-dev.txt                  # runtime + pytest, matplotlib, pymupdf

# Build the demo shop from saved model outputs (no API key, no cost)
python -m margin_guard.seed --reset
python -m margin_guard.ingest --replay evals/results/extractions.json
python -m margin_guard.coordinator --replay evals/results/decisions.json

# Console
uvicorn margin_guard.api:app --port 8000
cd frontend && npm install && npm run dev            # http://localhost:5001, proxies /api to 8000
npm run build                                        # tsc -b && vite build

python -m pytest                                     # no API calls
python -m pytest tests/test_coordinator.py           # one file
```

Reports from the CLI: `python -m margin_guard.leakage`, `.backlog`, `.outcomes`, `.invoices check FILE`,
`.importer check DIR`.

ERP (needs Docker): `python -m margin_guard.erp setup | status | sync | push`. Odoo runs on localhost:8069; its key
lives in `.odoo/` (ignored) and expires within 3 months (`setup --new-key`).

### Evals

| Command | Cost |
|---|---|
| `python -m evals.eval_extraction --replay [--set holdout\|fresh\|attachments\|ocr]` | free |
| `python -m evals.eval_decisions --replay` | free |
| `python -m evals.promotion.report` | free, about a minute |
| `python -m evals.promotion.replay --batch --dry-run` | free, prints the plan |
| `python -m evals.eval_scenarios --replay`, `python -m evals.eval_approvals` | free |
| the three `eval_` commands above without `--replay`; `eval_decisions --fill` (new cards only) | paid |
| `python -m evals.promotion.replay --batch` | paid, about $13 in full |

Don't start a paid run without asking. Reports land in `evals/results/`.

## How it fits together

```
email -> ingest/parser (Claude reads) -> catalog/units/money (normalize) -> events (append-only)
      -> coordinator (LangGraph: load, impact, restate, decide, persist) -> console -> actions -> erp/outbox
```

- `impact.py`: margin arithmetic. `decide.py`: rules first, Claude only for below-floor judgment calls, plus the draft.
- `actions.py`: everything a person can do. `api.py` is a thin layer over it; put behavior in `actions.py`.
- `attachments.py`, `ocr.py`: price sheets and scans. `importer.py`, `shops.py`: a shop's own data from 9 CSVs.
- `leakage.py`, `backlog.py`, `outcomes.py`, `quotecheck.py`, `invoices.py`: one module per report or check.
- `erp/`: `sync.py` and `outbox.py` know nothing about Odoo. A new ERP is a new adapter behind `adapter.py`.
- `frontend/src/components/*Lane.tsx`: one per console page. State is in `hooks/useConsole.ts`, helpers in `lib/`.
- `data/pricing_policy.md` is the policy the decision prompt loads. `evals/promotion/` gates changes to it.

## Rules that must hold

- **The model never computes money.** Prices and margins come from code, in `Decimal`, rounded once through `money.py`.
- **Doubt goes to a person:** ambiguous material, a move over 30%, no effective date, foreign currency, low extraction
  confidence, an attachment that wasn't read completely, and every price read by OCR.
- **Nothing is approved automatically,** and what a person does can be undone.
- **Each material has exactly one costing supplier.** If that is unclear, stop; don't guess.
- **Outcomes never go to the model.** That also keeps cached decisions valid.
- **The ERP gets only what a person approved,** queued in the same transaction, checked against the ERP first, and safe
  to retry.

## Gotchas

- "Today" is fixed at 2026-10-15 (`MG_AS_OF`), and the seed is deterministic. Gold labels depend on both, so a change to
  `seed.py` can invalidate the evals.
- Changing the decision prompt or `pricing_policy.md` makes `decisions.json` and the promotion results out of date. The
  cache key covers the quote and the change, not the prompt, so `--replay` won't warn you.
- `seed --reset` refuses while the API has the database open (Windows locks the file). Stop uvicorn first.
- The dev server uses port 5001 because Windows reserves the range around 5173.
- Without `ANTHROPIC_API_KEY` the replayed demo works; reading a new email doesn't. Other settings: `.env.example`,
  plus `MG_TESSERACT` and `MG_SHOPS_DIR`.

## Leave alone

- `evals/results/extractions_holdout.json` and its 9/10 score: a blind run from before the fixes. Don't re-run it to
  improve the number.
- `data/replay_cases_shop.json`: a frozen snapshot that keeps promotion results comparable. Don't run
  `evals.promotion.cases --snapshot`.
- `evals/reference_policy.py`: an answer key written independently of `decide.py`. Never import one from the other or
  edit it to make an eval pass.

## Console

Follow `DESIGN.md`: dark slate only; blue means clickable, terracotta means below floor or lost, amber means a person is
needed; one filled button per screen. Copy is plain English with no internal ids, and never implies real customers.
The visual direction is settled, so extend it rather than redesign it.
