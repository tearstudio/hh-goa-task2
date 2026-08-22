# Task 2 — Frontend Integration Document

Status: FRONTEND INTEGRATION FREEZE — the visual implementation is approved.
This document is for **integration preparation only**. Do not redesign, restyle,
restructure, or replace the Goa world. Do not modify the visual architecture
unless required for a functional integration bug.

Source of truth for the wire contract: `shared/API_CONTRACT.md` (frozen).
Frontend-side types: `frontend/src/types/rag.ts` and `frontend/src/types/task2.ts`.

Convention used below: where the current frontend does **not** define a value or
behavior, the document explicitly writes **"NOT DEFINED IN FRONTEND YET"**.
Nothing is silently guessed.

---

## 1. Current component architecture

```
App (frontend/src/App.tsx)
└─ GameProvider (frontend/src/game/gameState.tsx)  — game phase reducer
   └─ GameShell
      ├─ useVoiceTask()                            — Task 2 state machine
      ├─ GameWorld (components/GameWorld/index.tsx) — strict visual layers:
      │   world-background  → <img> Goa artwork (object-fit: cover)
      │   world-atmosphere  → CloudIntro / cloud layer
      │   world-effects     → GoaEnvironment (ambient: clouds, motes, sparkles)
      │   hero-layer        → HeroCharacter (CharacterAnimation)
      │   interaction-layer → VoiceInteraction (in-world mic orb)
      │   ui-overlay-layer  → TutorialScreen | TaskScreen
      │   game-cursor-layer → GameCursor (pixel reticle)
      └─ CSS: component-scoped .css files imported by each component
```

UI components (all under `frontend/src/components/` and `frontend/src/screens/`):

| Component | File | Role |
| --- | --- | --- |
| `GameWorld` | `components/GameWorld/index.tsx` | Renders the layered world (approved — do not change). |
| `HeroCharacter` | `components/Character/` | Hero; poses `entrance/wave/walk/idle`. |
| `CloudIntro` | `components/CloudIntro/` | Opening cloud cover/reveal. |
| `GoaEnvironment` | `components/GoaEnvironment/` | Ambient-only world effects. |
| `VoiceInteraction` | `components/VoiceInteraction/` | In-world mic orb + label + hint (calls `onBegin`/`onFinish`). |
| `VoiceMic` | `components/VoiceMic/` | Pixel mic glyph; `active` prop. |
| `VoiceWaveform` | `components/VoiceWaveform/` | Animated bars; `idle/listening/processing`. |
| `TutorialScreen` / `TutorialBox` | `screens/TutorialScreen.tsx`, `components/TutorialBox/` | Briefing dialogue near the hero. |
| `TaskScreen` | `screens/TaskScreen.tsx` | HUD overlay: `TaskStatus` + `ResultJournal`. |
| `TaskStatus` | `components/TaskStatus/` | Top-left mission plaque. |
| `ResultJournal` | `components/ResultJournal/` | Right-side parchment journal (mobile bottom sheet). |
| `QuestionPanel` | `components/QuestionPanel/` | "You asked" — `turn.question.transcript`. |
| `AnswerPanel` | `components/AnswerPanel/` | "Grounded answer" — `turn.answer.text`. |
| `SourcesPanel` | `components/SourcesPanel/` | Source list with id, score %, toggleable snippet. |
| `GameCursor` | `components/GameCursor/` | Pixel reticle cursor. |

## 2. Task 2 state machine

**Game phase reducer** (`frontend/src/game/gameState.tsx`, `GamePhase`):

```
INTRO → CLOUD_OPENING → CHARACTER_ENTER → TUTORIAL → CHARACTER_MOVE
      → TASK_READY → (RECORDING → PROCESSING → ANSWER | REFUSED | ERROR)
```

- The reducer also defines `ANSWER` and `REFUSED` phases carrying a
  `RagResponse`, and an action `RAG_RESOLVED`.
- **Important (current state):** the running Task 2 flow does **not** dispatch
  `RAG_RESOLVED`. `useVoiceTask` dispatches `TASK_READY` on success and
  `RAG_ERROR` on failure. The `ANSWER`/`REFUSED` branches exist in the reducer
  but are **not driven by the current flow** (`useVoiceTask.ts`).

**Voice task state machine** (`frontend/src/hooks/useVoiceTask.ts`, `VoiceState`):

```
IDLE → LISTENING → PROCESSING → RESULT
   ↘            ↘
    └──────────→ ERROR
```

- `begin()`: re-entry guard → `service.start()` → LISTENING → `RECORDING_START`
  → starts a `taskListenMs` (2400 ms) auto-finish timer.
- `finish()`: clear timer → PROCESSING → `RECORDING_STOP` + `PROCESSING_START`
  → `await service.stop()` → on resolve: RESULT + `TASK_READY`; on throw:
  ERROR + `RAG_ERROR(message)`.
- `reset()`: cancels the service, clears turn/error, back to IDLE + `TASK_READY`.

## 3. Voice interaction states

`VoiceState` (from `types/task2.ts`): `'idle' | 'listening' | 'processing' | 'result' | 'error'`.

Rendered by `VoiceInteraction` (orb labels):

| State | Orb label | Interaction | Notes |
| --- | --- | --- | --- |
| `idle` | "Tap to speak" | click → `onBegin` | Hint visible. |
| `listening` | "Listening..." | click → `onFinish` | Mic active; waveform bounces; auto-finish timer runs. |
| `processing` | "Thinking..." | orb disabled | Waveform "processing"; mic inactive. |
| `result` | "Answer ready" | click → `onBegin` (ask again) | Journal visible. |
| `error` | "Tap to retry" | click → `onBegin` | Label shows the error message from the service. |

## 4. Task2Service interface

Defined in `frontend/src/types/task2.ts` — the **adapter seam**. The UI calls
only this interface.

```ts
export interface Task2Service {
  /** Enter listening state. */
  start(): Promise<void>;
  /** Stop listening, simulate processing, and resolve with a turn. */
  stop(): Promise<TaskTurn>;
  /** Abort any in-flight work. */
  cancel(): void;
  readonly active: boolean;
}
```

## 5. All request/input types

- `TaskQuestion` (`types/task2.ts`):
  ```ts
  interface TaskQuestion { transcript: string; language: string; }
  ```
- Wire-level request (`types/rag.ts`):
  ```ts
  interface RagQuery { audio: Blob; language: LanguageCode; }
  type LanguageCode = 'auto' | 'ta' | 'hi' | 'en' | string;
  ```
- `RecordingResult` (`voice/audioTypes.ts`): `{ blob: Blob; mimeType: string; durationMs: number }`.
  Produced by `VoiceRecorder`; **not currently wired into the Task 2 flow** (see §12).

## 6. All response/output types

- `TaskTurn` (`types/task2.ts`): `{ question: TaskQuestion; answer: TaskAnswer }`.
- Wire-level `RagResponse` (`types/rag.ts`):
  ```ts
  interface RagResponse {
    status: RagStatus;            // 'answered' | 'refused' | 'error'
    transcript: string;
    language: string;
    answer: string | null;
    sources: RagSource[];         // { id, text, score }
    grounded: boolean;
    latencyMs: number;
    metadata: RagMetadata;        // sttProvider, chunkingStrategy, retrievalStrategy, reranker
    error: RagErrorDetail;        // { code: string | null, message: string | null }
  }
  ```
- `RagStatus` (rag.ts): `'answered' | 'refused' | 'error'`.

## 7. Question structure

- UI: `TaskTurn.question` → `TaskQuestion { transcript, language }`.
- Rendered by `QuestionPanel` as: **"You asked"** + `“{transcript}”`.
- Source of the transcript today: hardcoded `MOCK_QUESTION` in
  `frontend/src/mock/task2Mock.ts`. The real pipeline must supply the
  recognized STT text (see §24).

## 8. Answer structure

- UI: `TaskTurn.answer` → `TaskAnswer { text, grounded, sources }`.
- Rendered by `AnswerPanel` as: **"Grounded answer"** + `text`, plus a
  **"Grounded"** badge when `grounded === true`.

## 9. Source structure

- UI: `TaskAnswer.sources` → `TaskSource[]` (`types/task2.ts`):
  ```ts
  interface TaskSource {
    id: string;
    title: string;
    snippet: string;
    score: number;            // 0..1
    kind: TaskSourceKind;     // 'document' | 'web' | 'faq'
    openUrl?: string;
  }
  ```
- Rendered by `SourcesPanel`: one row per source — `title`, `id`, score as
  `Math.round(score * 100) + '%'`, and a toggle that reveals `snippet`.
- Backend wire form is `RagSource { id, text, score }` (`types/rag.ts`).
  Field mapping from `RagSource` → `TaskSource` is **NOT IMPLEMENTED in any
  real adapter yet** (the mock hardcodes it). Gaps: `RagSource` has no
  `title`, no `kind`, and uses `text` (not `snippet`). See §27 and checklist.

## 10. Relevance/score fields

- Present in both types: `RagSource.score` (`number`, 0..1) and
  `TaskSource.score` (`number`, 0..1).
- Rendered as `Math.round(score * 100)%` in `SourcesPanel`.
- Semantic meaning / threshold policy: **NOT DEFINED IN FRONTEND YET** — the
  frontend treats it as an opaque 0..1 number and does not filter on it.

## 11. Error structure

Two distinct error surfaces:

1. **Transport/HTTP errors** — `HttpRagApi` (`services/ragApi.ts`) throws
   `RagApiError` with `code: 'timeout' | 'network' | 'http_error'`, `message`,
   and optional `status`. Raised for network failure, request abort (20 s
   timeout), and non-2xx responses. This is **not JSON**; it is a thrown
   `Error` subclass.
2. **In-body error** — a 2xx response with `status: 'error'` carries
   `error: { code: string | null, message: string | null }`.

UI handling today (`useVoiceTask.finish`): any thrown `Error` from
`service.stop()` becomes the message shown in the orb label and the game
`ERROR` phase. The in-body `RagResponse.status === 'error' | 'refused'`
branch is handled in the reducer (`RAG_RESOLVED`) but **not dispatched by the
current flow** (see §2).

## 12. Which component calls Task2Service

- **Direct caller:** the hook `useVoiceTask` (`hooks/useVoiceTask.ts`), whose
  default service is the singleton `task2Service` exported from
  `services/task2MockService.ts`. It is invoked once by `GameShell` in
  `App.tsx` (`const task = useVoiceTask()`).
- **Triggering component:** `VoiceInteraction` (interaction layer) — it does
  **not** touch `Task2Service` directly; it receives `onBegin={task.begin}` /
  `onFinish={task.finish}` props from `App.tsx`.
- Not wired anywhere (available building blocks, currently unused by the flow):
  `useVoiceRecorder` (`hooks/useVoiceRecorder.ts`), `VoiceRecorder`
  (`voice/recorder.ts`), `useRagQuery` (`hooks/useRagQuery.ts`), and
  `createRagApi()` (`services/ragApi.ts`).

## 13. Where the real backend adapter must be connected

The single required seam is the **`Task2Service` implementation**.

- Today: `MockTask2Service` in `services/task2MockService.ts` returns a
  hardcoded turn (`buildMockTurn()` from `mock/task2Mock.ts`) and never makes
  an HTTP call.
- Required: a real adapter (e.g. `services/task2RealService.ts`) that
  `implements Task2Service` and, inside `stop()`:
  1. stops the `VoiceRecorder` to obtain the `RecordingResult.blob`,
  2. calls the RAG HTTP client — `HttpRagApi.query({ audio: blob, language: 'auto' })`
     (already implemented in `services/ragApi.ts`, selected via `createRagApi()`),
  3. maps `RagResponse` → `TaskTurn` and `throw`s on
     `status: 'error' | 'refused'` so `useVoiceTask` enters the ERROR state.
- Then swap the default in `useVoiceTask.ts` (`import { task2Service }` → the
  real adapter) or inject it. **No visual component changes.**

`HttpRagApi`, `createRagApi()`, `useRagQuery`, `useVoiceRecorder` already
exist and are contract-correct, but they are **not yet connected** to the
Task 2 flow. That wiring is the integration task.

## 14. Which files Naresh must NOT modify

Frozen / approved — do not touch:

- `shared/API_CONTRACT.md` — the frozen wire contract.
- `frontend/src/types/rag.ts` and `frontend/src/types/task2.ts` — contract types.
- `frontend/src/services/ragApi.ts` — contract-facing HTTP client (behavior
  frozen; config only via env).
- `frontend/src/hooks/useVoiceTask.ts` — the voice state machine.
- `frontend/src/voice/*` — recorder abstraction.
- Everything visual (approved freeze): `App.tsx` layout/wiring, `GameWorld`,
  `GoaEnvironment`, `CloudIntro`, `Character/*`, `VoiceInteraction`,
  `VoiceMic`, `VoiceWaveform`, `TaskScreen`, `TaskStatus`, `ResultJournal`,
  `QuestionPanel`, `AnswerPanel`, `SourcesPanel`, `TutorialScreen`,
  `TutorialBox`, `GameCursor`, `screens/*`, all `*.css`.
- `frontend/src/game/*` — game config and phase reducer.
- `.env.example` files.

## 15. Which files Naresh is allowed to modify

- `backend/**` — the actual backend implementation.
- A **new** real `Task2Service` adapter (e.g. `frontend/src/services/task2RealService.ts`).
- The mock seam files for local dev only: `mock/task2Mock.ts` (sample content),
  `mockRagApi.ts` (dev mock).
- `frontend/.env` / `frontend/.env.local` (values only, never committed keys).
- `frontend/vite.config.ts` proxy target (dev-only).
- `frontend/src/services/task2MockService.ts` — only to change which adapter is
  exported as the default `task2Service` if that is the chosen switch point.

## 16. Environment variables required

From `frontend/.env.example` / `.env.example` (root):

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_USE_MOCK` | `true` | `true` → `MockRagApi`; `false` → `HttpRagApi` (real backend). |
| `VITE_API_BASE_URL` | `/api/v1` | Base URL for `POST .../rag/query`. `/api/v1` with the Vite proxy. |

Backend-only (never in frontend code or committed): `SARVAM_API_KEY`,
`ELEVENLABS_API_KEY`. The browser never holds provider credentials.

Dev-only URL params (not env): `?skip=1` jumps straight to task-ready;
`?mockFail=1` makes `MockTask2Service.stop()` throw (exercises the ERROR UI).

## 17. API endpoint expected by frontend

**Defined in the frontend:** `POST /api/v1/rag/query`.

- `ragApi.ts`: `baseUrl` default `'/api/v1'` + path `/rag/query`.
- `gameConfig.ts`: `apiBaseUrl: '/api/v1'`, `ragEndpoint: '/rag/query'`.
- Dev proxy (`vite.config.ts`): `/api` → `http://localhost:8000`
  (so `/api/v1/rag/query` → `http://localhost:8000/api/v1/rag/query`).

## 18. HTTP method

`POST` (`HttpRagApi.query`, `services/ragApi.ts`).

## 19. Request JSON shape

**There is no JSON request.** The frontend sends
`multipart/form-data` (`FormData`, `services/ragApi.ts`):

| Form field | Value |
| --- | --- |
| `audio` | recorded Blob/File (name defaults to `recording.webm`; WebM/Opus preferred) |
| `language` | `'auto'` (default) \| `'en'` \| `'hi'` \| `'ta'` |

## 20. Response JSON shape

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

Typed as `RagResponse` in `types/rag.ts`. `latencyMs` and `metadata` are typed
but **not rendered by any current component** (metadata was intended for the
HUD per `API_CONTRACT.md`; see checklist).

## 21. Error response shape

- Transport/HTTP: `RagApiError { code: 'timeout'|'network'|'http_error', message, status? }`
  thrown (not JSON).
- In-body (HTTP 2xx): `status: 'error'` with
  `error: { code: string | null, message: string | null }`.
- The UI surfaces the thrown `Error.message` in the orb label and game ERROR
  phase. In-body `status` branching is not wired into the current flow (§2).

## 22. Mock adapter location

- `frontend/src/services/task2MockService.ts` — `MockTask2Service` + singleton
  `task2Service`. This is the adapter `useVoiceTask` actually calls.
- `frontend/src/mock/task2Mock.ts` — hardcoded sample turn (`buildMockTurn`).
- `frontend/src/services/mockRagApi.ts` — `MockRagApi`, mirrors the frozen
  `RagResponse` shape; selected by `createRagApi()` when `VITE_USE_MOCK !== 'false'`.
- `frontend/src/hooks/useRagQuery.ts` — hook around whichever `RagApi` is selected.

## 23. How to switch mock → real backend

Two independent seams:

1. **RagApi seam (ready):** set `VITE_USE_MOCK=false` in `frontend/.env`
   (optionally `VITE_API_BASE_URL` to the real origin). `createRagApi()`
   returns `HttpRagApi` calling `POST /api/v1/rag/query`. This affects
   `useRagQuery` only — **it does not affect `useVoiceTask`**.
2. **Task2Service seam (the required one):** implement the real
   `Task2Service` adapter (audio capture via `VoiceRecorder` + `HttpRagApi`
   + `RagResponse → TaskTurn` mapping) and make it the default service used
   by `useVoiceTask`. This is where the app actually goes from mock to real.

Full switch requires **both**: `VITE_USE_MOCK=false` (so the HTTP client is
real) and the real `Task2Service` wired into `useVoiceTask`.

## 24. STT result → frontend question flow

- Wire: `RagResponse.transcript` is the recognized text.
- UI: `TaskTurn.question.transcript` is rendered by `QuestionPanel`
  ("You asked").
- Mapping `transcript → TaskTurn.question.transcript`: **NOT IMPLEMENTED in a
  real adapter yet** (mock returns hardcoded `MOCK_QUESTION.transcript`).
- Target shape is ready; the real adapter must copy `transcript` into the
  turn's question. `language` is carried alongside (`TaskTurn.question.language`).

## 25. Translation result → frontend question flow (if present)

- The frontend sends `language: 'auto'` and expects `RagResponse.language`
  back. Supported codes: `auto | en | hi | ta` (`gameConfig.languageOptions`).
- **A separate "translated question" field does not exist.**
  `NOT DEFINED IN FRONTEND YET` — the question panel renders only
  `transcript` verbatim. If the backend returns a translation, it must be
  reflected in `transcript` (post-translation text) for the UI to show it.

## 26. RAG result → ResultJournal

- `useVoiceTask` stores the resolved `TaskTurn`; `ResultJournal` renders it
  only when non-null (`ResultJournal/index.tsx`).
- `TaskTurn.answer.text` → `AnswerPanel` ("Grounded answer" + text + Grounded
  badge when `answer.grounded`).
- `TaskTurn.question.transcript` → `QuestionPanel` ("You asked").
- `TaskTurn.answer.sources` → `SourcesPanel` (see §27).
- The mapping `RagResponse.answer → TaskTurn.answer.text` is **NOT IMPLEMENTED
  in a real adapter yet** (mock uses hardcoded `buildMockTurn`).

## 27. Sources → Sources section

- Wire: `RagResponse.sources: RagSource[]` where
  `RagSource = { id, text, score }`.
- UI: `SourcesPanel` expects `TaskSource[]` where
  `TaskSource = { id, title, snippet, score, kind }`.
- Required mapping (not implemented anywhere yet):
  - `id` → `id` (exact).
  - `score` → `score` (exact; rendered as `round(score*100)%`).
  - `text` → `snippet` (convention, **NOT DEFINED IN FRONTEND YET** — no real
    adapter performs this today).
  - `title` — **no backend field exists** (`NOT DEFINED IN FRONTEND YET`;
    contract change or frontend fallback needed, e.g. deriving from `id`).
  - `kind` — **no backend field exists** (`NOT DEFINED IN FRONTEND YET`;
    the mock hardcodes `'document'`/`'faq'`).

## 28. Loading/processing behavior

- `idle` → click: `begin()` → `service.start()` (recording), LISTENING,
  `RECORDING_START`, auto-finish timer `taskListenMs` = 2400 ms.
- Click again / timer fires: `finish()` → `RECORDING_STOP` + `PROCESSING_START`
  → PROCESSING (orb disabled, waveform "processing", label "Thinking...").
  The mock adds `taskProcessMs` = 1600 ms of artificial delay before
  resolving.
- Resolve → RESULT ("Answer ready"), `TASK_READY`, journal appears.
- No spinner/modal is used; the processing state is shown through the orb
  waveform and HUD plaque. The real adapter should keep `stop()` pending while
  the backend works so the PROCESSING state persists.

## 29. Error behavior

- Any rejection from `service.stop()` → `useVoiceTask` sets ERROR, extracts
  `err.message`, dispatches `RAG_ERROR(message)`. The orb re-enables and the
  label shows the error message ("Tap to retry" style).
- `RagApiError` transport codes (`timeout`/`network`/`http_error`) are the
  expected rejects from `HttpRagApi`.
- In-body `status: 'error'` / `status: 'refused'` responses are **not** yet
  turned into rejects by any adapter — the reducer supports them via
  `RAG_RESOLVED`, but the flow does not dispatch it (§2).

---

## FRONTEND → BACKEND INTEGRATION CHECKLIST

| # | Connection point | Status |
| --- | --- | --- |
| 1 | HTTP endpoint `POST /api/v1/rag/query` | READY (`HttpRagApi` implemented) |
| 2 | Request body: `multipart/form-data` with `audio` + `language` | READY |
| 3 | Response parsed as `RagResponse` JSON | READY (types + client) |
| 4 | `status: 'answered'` → answer shown | REQUIRES BACKEND (mapping into `TaskTurn` + wiring into `useVoiceTask` not done) |
| 5 | `transcript` (STT) → "You asked" question panel | REQUIRES BACKEND (real transcript; mapping not implemented) |
| 6 | `answer` → "Grounded answer" panel | REQUIRES BACKEND (mapping not implemented) |
| 7 | `grounded` → Grounded badge | READY (field consumed by `AnswerPanel`) |
| 8 | `sources[].id` + `sources[].score` → Sources section | READY (fields consumed; % render) |
| 9 | `sources[].text` → snippet toggle | REQUIRES BACKEND (mapping convention not defined/implemented) |
| 10 | `sources[].title` → source title | REQUIRES BACKEND (no such field in contract) |
| 11 | `sources[].kind` (document/web/faq) | REQUIRES BACKEND (no such field in contract) |
| 12 | `score` semantics / filtering threshold | NOT DEFINED IN FRONTEND YET |
| 13 | `latencyMs` | READY (typed) — not rendered |
| 14 | `metadata` → HUD | REQUIRES BACKEND (typed; no component renders it) |
| 15 | `status: 'error'` in-body → ERROR state | REQUIRES BACKEND (adapter must throw; flow not wired) |
| 16 | `status: 'refused'` → REFUSED state | REQUIRES BACKEND (reducer supports; flow not wired) |
| 17 | Transport errors (timeout/network/http) → ERROR UI | READY (`RagApiError` → `useVoiceTask` catch) |
| 18 | `error.code` / `error.message` in-body → UI message | REQUIRES BACKEND (adapter must map into thrown message) |
| 19 | Audio capture (`VoiceRecorder`) into the flow | REQUIRES BACKEND (recorder exists, not wired) |
| 20 | Language negotiation (`auto\|en\|hi\|ta`) | READY (request field) |
| 21 | Translation display | NOT DEFINED IN FRONTEND YET |
| 22 | Mock switch `VITE_USE_MOCK=false` | READY (for `RagApi` seam only) |
| 23 | Real `Task2Service` wiring into `useVoiceTask` | REQUIRES BACKEND (the main integration task) |
| 24 | Dev proxy `/api` → backend | READY (`vite.config.ts` → `http://localhost:8000`) |
| 25 | CORS for non-proxied direct calls | REQUIRES BACKEND (backend must allow the frontend origin) |