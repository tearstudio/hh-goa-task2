# API Contract — POST /api/v1/rag/query

Frozen team contract. Derived from `HH_Goa_Task2_FINAL_LOCKED_TEAM_RULEBOOK_v2.pdf`.

The frontend depends ONLY on this contract. Backend owners (Naresh / Akilash) may
change internal providers without changing this shape. Any change to this contract
requires team agreement and must be coordinated in this file.

## Request

```
POST /api/v1/rag/query
Content-Type: multipart/form-data
```

| Field | Type | Notes |
| --- | --- | --- |
| `audio` | file | Browser-recorded audio blob (e.g. WebM/Opus, WAV). |
| `language` | string | `auto` \| `ta` \| `hi` \| `en` \| ... |

## Response

```json
{
  "status": "answered | refused | error",
  "transcript": "string",
  "language": "string",
  "answer": "string | null",
  "sources": [ { "id": "string", "text": "string", "score": 0.0 } ],
  "grounded": true,
  "latencyMs": 0,
  "metadata": {
    "sttProvider": "sarvam | elevenlabs",
    "chunkingStrategy": "string",
    "retrievalStrategy": "string",
    "reranker": "string"
  },
  "error": { "code": "string | null", "message": "string | null" }
}
```

## Field semantics

- `status` — `answered` (grounded answer), `refused` (guardrail/refusal),
  `error` (pipeline/HTTP failure with `error` populated).
- `transcript` — recognized text from the STT stage.
- `language` — detected/requested language.
- `answer` — generated answer; `null` for refused/error.
- `sources` — real retrieved evidence in the final build; never fabricated.
- `grounded` — grounding check result for the answer.
- `latencyMs` — measured by the backend/orchestration layer.
- `metadata` — provider/strategy labels surfaced in the UI HUD.
- `error` — machine-readable code + human message; `null` when no error.

## Frontend rule

- The browser calls ONLY this endpoint. No STT/vector/LLM secrets ever ship in
  frontend code.
- Frontend reads these fields via `frontend/src/types/rag.ts`.
- The mock service (`frontend/src/services/mockRagApi.ts`) mirrors this exact
  shape during development and is swapped off via `VITE_USE_MOCK=false`.
