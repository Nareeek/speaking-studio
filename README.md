# Speaking Studio

An English speaking journey with 12 lessons: listening, sentence building, grammar duels, flashcards and a speaking journal.

[Play the live version](https://speaking-studio.valiantcomet32.chatgpt.site) · [Current state and known defects](docs/CURRENT_STATE.md)

## Run locally

You need Node 22.13 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. Guest play works straight away and saves in the browser.

To try account saving, create the local database once, then restart `npm run dev` and choose **Sign in**. The development server signs you in as a test user. No real account is involved.

```sh
npm run db:local
```

## Check your changes

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | TypeScript types |
| `npm test` | Grammar rules, flashcard scheduling and lesson content |
| `npm run test:engine` | The compiled Rust and C++ modules |
| `npm run build` | Production bundle |
| `npm run test:e2e` | Whole lessons in Chromium against the built app. Build first, and run `npx playwright install chromium` once |

`public/engine/README.md` explains how to rebuild the WebAssembly modules.

## Hosting

The app is a Cloudflare Worker with a D1 database (`DB`) and an R2 bucket (`BUCKET`). OpenAI Sites hosts it and handles sign-in.

**Do not deploy it anywhere else as it is.** The server trusts the `oai-authenticated-user-id` request header. Without a gateway that removes that header from incoming requests, anyone can read and change any user's data.

Merging to `main` does not update the live site. Sites publishes from its own copy of the source.
