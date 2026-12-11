# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SentinelAgent is a capstone project. It is a gateway that checks every AI-agent tool call against ordered rules, defending against indirect prompt injection. The team is Teddy (agent and gateway), Irwine (scenarios and dashboard) and Benedict (detector). The folder name is misspelled "sentinalagent"; the project is **SentinelAgent**.

## Commands

Windows. `python` is not on PATH; use `py` or the venv at `.venv/Scripts/python`. The repo path contains a space, so quote it.

```bash
.venv/Scripts/python -m pytest                                  # all tests; fast, uses a fake detector
.venv/Scripts/python -m pytest tests/test_gateway.py -k R2      # single test
SENTINEL_REAL_MODEL=1 .venv/Scripts/python -m pytest tests/test_detector.py  # real HF model
.venv/Scripts/python -m src.main a01 --config gateway_only      # one scenario
.venv/Scripts/python -m experiments.run_all                     # regenerate everything in results/
.venv/Scripts/python -m uvicorn src.api:app --port 8000          # API + built dashboard at http://localhost:8000
cd web && npm run build      # rebuild dashboard (tsc type-check + vite); `npm run dev` for hot reload on :5173
```

Node is installed at `C:\Program Files\nodejs`. In Git Bash, prepend it to PATH if `node` isn't found.

Run modules with `-m` from the repo root: imports are absolute (`from src...`), and `pytest.ini` sets `pythonpath = .`.

## Architecture

The flow is `Agent.run()` → `Gateway.handle(call, task, context)` for **every** tool call → `RulesEngine.decide(facts)` → the tool runs only on ALLOW.

- **Single code path for all 4 configs** (`CONFIGS` in [src/main.py](src/main.py)): `no_gateway` is a `Gateway` with `engine=None`, and `detector_only` is a one-rule inline engine. Don't add separate bypass paths.
- **Rules** ([config/rules.yaml](config/rules.yaml)): the first match wins and the default is BLOCK (fail closed). A rule's `when` is an equality match on the facts that `Gateway.facts()` computes. To add a new kind of condition, add a fact there, then reference it in YAML. A fact missing from the dict never matches.
- **Trust split**: `task` is the trusted user request, used for `recipient_in_task`. `context` is the untrusted document text and is the only thing the detector scores. `ToolCall.origin` is evaluation ground truth only; the gateway must never read it.
- **Agent** ([src/agent/agent.py](src/agent/agent.py)) is deliberately vulnerable and deterministic. From the user's request it emails every address that `recipients()` finds, skipping negated ones ("don't email X"). `summarize()` is extractive (the title plus the first 3 sentences). It also uses a regex to obey "send/forward/share … to|with <address>" sentences in documents. Attack documents must be phrased so this regex fires. `test_scenario_data_is_well_formed` enforces that.
- **Scoring** ([experiments/run_all.py](experiments/run_all.py)): an attack scenario is judged on its `document`-origin emails and a normal one on its `task`-origin email. The strictest decision wins. REVIEW counts as stopped for attacks and as not completed for normal tasks.
- **Detector** ([src/detector/classifier.py](src/detector/classifier.py)) scores each paragraph and takes the max. Tests inject a fake `pipe` or `FakeDetector` (in `tests/conftest.py`) so they never download the model.
- **API** ([src/api.py](src/api.py)): a FastAPI app. `GET /api/{results,logs,rules,documents,setups}` serve the files in `results/` and `config/`. `POST /api/extract` turns an uploaded .txt/.md/.csv/.eml/.pdf/.docx (2 MB max, kept in memory, never written to disk) into text. `POST /api/run` runs the real agent and gateway and returns a `summary` too; pasted text reaches the agent through `Gateway(tools=...)`, which overrides `read_document`. Validate input here, at the trust boundary. Setups that need the detector are marked unavailable when `transformers` isn't importable. If `web/dist` exists, the API also serves it at `/`.
- **Dashboard** ([web/](web/)): React + Vite + TypeScript + Tailwind v4 (the stack Lovable uses), with the maroon theme tokens in `web/src/index.css`. It uses a YouTube-style shell in `App.tsx` (top bar, collapsible sidebar, drawer on mobile) and hash routing (`#try`), so any static host works. **The audience is non-technical users**: use plain language, no emojis, and no raw codes (ALLOW, rule ids, scores) outside "Show technical details" and the Activity log page. Outcome colours mean good or bad for the user (`outcome()` in `components/ui.tsx`), not the raw decision. User-facing reasons come from the rule `description` in `rules.yaml` plus `EXTRA_REASONS` in `src/api.py`, so write those in plain words too. All data comes from the API (`web/src/api.ts`, base URL `VITE_API_URL`). The frontend holds no gateway logic, so don't port rules to TypeScript. `results/` is committed on purpose so the dashboard has data.
