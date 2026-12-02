# Showlio assistant

Add a useful, polished chatbot to the public landing page and signed-in home page. Configure the supplied Gemini credential for local development and the existing Vercel Showlio project. Use `gemini-3.5-flash-lite`, which is documented by Google, and verify access before claiming it works.

## Recommended design

Use one shared, compact floating assistant with Showlio's existing blue accent, typography and rounded surfaces. It opens as a conversation panel on desktop and an accessible bottom sheet on mobile. Include suggested questions, clear loading and retry states, a close button, keyboard support, and reduced-motion support. Keep conversations in the current tab's memory.

The landing assistant explains Showlio, profiles, portfolios, projects and account setup from a curated product guide. It can direct people to sign up or explore. It must not describe illustrative landing-page creators as real recommendations.

The signed-in assistant retrieves current creators and projects through the existing Supabase API using the caller's session and existing visibility rules. Rank relevant results using the question and recent conversation, then send only a small, bounded set of useful public fields to Gemini. Recommend real creators for requests such as 'Who can build an ecommerce website?', explain the match, and return clickable source links. Do not retrieve messages, email addresses, authentication records, hidden profiles, private projects or unpublished drafts.

## Alternatives considered

1. **Live retrieval from existing data (recommended):** works with current permissions, stays current, and needs no additional provider or indexing process.
2. **Vector search index:** can improve semantic matching for a large catalog, but requires embeddings, schema changes, indexing and synchronization. Defer until catalog scale makes this necessary.

## Backend and data flow

Add a server-side PHP chat endpoint and focused Gemini/retrieval helpers. Validate message length and bounded conversation history, check the request origin, preserve the existing session-slot behavior, and rate-limit requests using the existing persistent limiter. Treat retrieved text as untrusted content rather than instructions. The model cannot run SQL, change records or access arbitrary tools. Only return source URLs constructed by the server from actual retrieved records. If retrieval fails, report that recommendations are unavailable rather than inventing people.

Keep `GEMINI_API_KEY` on the server in ignored local configuration and Vercel secrets. Make `GEMINI_MODEL` configurable with `gemini-3.5-flash-lite` as the default. Never return either provider credentials or raw provider errors to the browser. If a provider rejects the supplied key or model, report the actual blocker.

## Verification and rollout

Test validation, origin checks, anonymous versus authenticated behavior, bounded retrieval, private-data exclusion, no-match responses, source links, provider errors and secret redaction. Run the project's checks and exercise the UI locally at desktop and mobile sizes. Deploy the completed implementation to the existing Vercel project and verify the landing page, PHP health endpoint and a real chat request. Preserve unrelated local migration changes.
