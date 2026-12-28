# Speaking Studio

Read `docs/CURRENT_STATE.md` before changing anything, and update it when a change makes it wrong.

- `app/page.tsx` is the main game. `app/studio.tsx` is a separate, older speaking lab at `/practice`, with its own lessons in `lib/practice.ts`.
- `app/api/` is the server. `lib/account.ts` is how the main game loads and saves an account. All of a user's progress is one JSON document in D1, guarded by a revision number. Recordings are in R2.
- Guest progress lives in IndexedDB and never reaches the server.
- `public/engine/` holds small Rust and C++ modules. The `.wasm` files are committed, so rebuild and commit them when the source changes.
- `scripts/`, `.openai/`, `worker/` and `lib/connector*` come from the OpenAI Sites template. Sites needs them, so change them only on purpose.

## Rules

- This repository is public. Never commit recordings, transcripts, personal mistake history, keys or personal details. Use invented sentences in tests.
- Do not add a paid service or a recurring cost without the owner's approval.
- A wrong grammar correction is worse than a missed one. Every rule in `lib/feedback.ts` needs a test for what it must leave alone.
- Applied migrations in `drizzle/` are permanent. Add a new one instead of editing.
- Before finishing, run `npm run typecheck && npm test && npm run test:engine && npm run build && npm run test:e2e`.
