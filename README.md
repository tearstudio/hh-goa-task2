# HH Goa 2026 — Task 2: Voice-Enabled RAG

Voice-enabled Retrieval-Augmented Generation system for HH Goa 2026 Task 2.
Speak a question -> speech-to-text -> chunking/vector retrieval -> answer generation
with grounding, guardrails and refusal handling.

## Team & Ownership

| Person | Role | Primary ownership |
| --- | --- | --- |
| Ravi Kumar | Frontend / UI / UX | `frontend/` |
| Naresh | Dataset / STT / Chunking / Retrieval | `backend/` (stt, data, chunking, retrieval) |
| Akilash | Orchestration / Rerank / Generation / Guardrails / Evaluation | `backend/` (reranking, generation, guardrails), `evaluation/` |

Authority: the official Hacker House Goa Task 2 PDF is the source of truth for
requirements. The team rulebook (`HH_Goa_Task2_FINAL_LOCKED_TEAM_RULEBOOK_v2.pdf`)
is the implementation/coordination contract. The shared API contract lives in
`shared/API_CONTRACT.md` and is frozen.

## Repository Structure

```
frontend/    React + TypeScript + Vite UI (Ravi)
backend/     FastAPI service (Naresh + Akilash)
evaluation/  Benchmark runner, P50/P70/P100 (Akilash)
shared/      Frozen API contract
docs/        Team documentation
```

## Run the Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend uses the mock RAG API by default so UI development works before the
backend is ready. Set `VITE_USE_MOCK=false` in `frontend/.env` to hit the real
backend at `POST /api/v1/rag/query` (the Vite dev server proxies `/api` to the
backend, default `http://localhost:8000`).

## Key Commands

- `npm run dev` — start Vite dev server
- `npm run build` — TypeScript check + production build
- `npm run typecheck` — TypeScript-only check

See `frontend/` for frontend details and `shared/API_CONTRACT.md` for the API.
