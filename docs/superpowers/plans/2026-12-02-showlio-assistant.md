# Showlio Assistant Implementation Plan

> **For agentic workers:** Execute the approved design task by task, with tests before behavior changes and review before deployment. Independent frontend and backend work may run in parallel with the contract below.

**Goal:** Ship Gemini 3.5 Flash-Lite chat on the landing page and authenticated home page, with grounded creator/project recommendations.

**Architecture:** A shared JavaScript panel calls a PHP endpoint. The PHP service retrieves a bounded set of public records through the caller's Supabase permissions and supplies relevant excerpts to Gemini. No new database tables or index are required.

**Tech stack:** Existing PHP, vanilla JavaScript, Tailwind build, Supabase REST, Gemini REST and Vercel CLI.

## Global constraints

- Preserve unrelated migration edits and existing account/session-slot behavior.
- Server-only `GEMINI_API_KEY`; model `gemini-3.5-flash-lite`.
- Never use the Supabase secret key for recommendation retrieval.
- Public, discoverable profiles and published, non-hidden projects only; bounded history and source text.
- Source URLs are constructed and allowlisted by the server; browser rendering must not interpret model output as HTML.

## API contract

`POST /api/chat` with JSON `{message: string, history: [{role: "user"|"assistant", content: string}], context: "landing"|"workspace"}`. The message is limited to 2000 characters and history to the most recent 8 validated turns. Workspace mode requires a signed-in session using `X-Showlio-Slot`. Success is `{reply: string, sources: [{id: string, type: "creator"|"project", title: string, subtitle: string, url: string}]}`. Errors use `{error: string}` and appropriate HTTP status codes. The browser sends credentials only to its own origin and maintains history in memory.

## Task 1: Backend and grounded retrieval

Files: `src/services/assistant.php`, `src/controllers/ChatController.php`, `src/config/app.php`, `src/bootstrap.php`, `api/index.php`, `tests/assistant.test.mjs`.

- [x] Add failing behavioral tests for request validation, relevance ranking, source sanitization, visibility filtering, prompt boundaries, provider parsing and secret-safe errors. Execute with `node --test tests/assistant.test.mjs` and confirm failure before implementation.
- [x] Implement bounded PHP helpers. Use `supabase_request(..., $token)` with the publishable key and explicit visibility filters. Restrict retained fields to names, usernames, headlines, bios, skills, project summaries and safe source identifiers.
- [x] Implement origin checking, authentication for workspace requests, persistent per-IP and per-account limits, Gemini generation with bounded output, and friendly failure responses.
- [x] Run focused tests and inspect a real local chat response.

## Task 2: Shared accessible chat UI

Files: `public/assets/js/assistant.js`, `src/styles/assistant.css`, `src/styles/app.css`, `public/index.html`, `public/app/index.html`, frontend behavioral tests as needed.

- [x] Build one floating launcher and responsive panel matching Showlio. Use plain text rendering, separate linked source rows, suggested questions, loading state, a useful retry action and a new-chat control.
- [x] Wire `slotHeaders` and `rememberSlot`, bounded in-memory history, mobile keyboard layout, Escape and focus behavior. Respect reduced motion and support sending by Enter with Shift+Enter for a newline.
- [x] Add shared CSS import and scripts to both target pages. Verify both pages and compiled assistant assets load successfully.
- [ ] Desktop/mobile visual inspection: blocked by unavailable browser access host; native/browser inventory also unavailable. Responsive rules and accessibility behavior received code review, but no browser screenshots were captured.

## Task 3: Configuration, review and rollout

Files: `.env.example`, `scripts/vercel-env.mjs`, `README.md`, `docs/DEPLOYMENT.md`.

- [x] Ensure env-sync includes Gemini variable names and the sanitized example documents the model. The real local and Vercel credentials are already configured and verified.
- [x] Run `npm.cmd run check`; investigate regressions against baseline. Review the final diff for private-data exposure, prompt injection, untrusted URLs and unrelated edits.
- [x] Build and deploy the reviewed source to the linked existing Vercel project, excluding local secrets, database migration scratch files and test artifacts.
- [x] Verify the canonical landing page, `/app/`, `/api/health`, a real public chat, and authenticated retrieval behavior where the available session permits it. Report any unverified limits accurately.

## Verification result

The isolated assistant release passed all 163 tests and the complete syntax/CSS build check. A separate reviewer found three issues (large multilingual history, crowded-catalog project evidence and eight-source rendering); each was fixed and rechecked. Live local and production calls returned 200 for public chat and authenticated recommendations, with links checked against actual portfolio data. Temporary test accounts were removed after each smoke test. The release is live at https://showlio-seven.vercel.app/ (deployment `dpl_13uuzNC4P8FyuWb7LaRV33QJiiAz`). Concurrent unrelated portfolio edits were excluded from the release and preserved in the workspace.
