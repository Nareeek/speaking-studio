[Play Speaking Studio](https://speaking-studio.valiantcomet32.chatgpt.site) · [Download the full source](./speaking-studio.zip)

Extract `speaking-studio.zip` and open the enclosed `speaking-studio` folder before running the commands below. The archive includes the web app, Rust and C++ source, WebAssembly binaries, tests, artwork, and all 90 audio clips.

# Speaking Studio

An English speaking journey with 12 lessons, listening, phrase building, grammar duels, flashcards and a speaking journal.

## Run locally

Use Node 22.13 or later. Run `npm ci`, then `npm run dev`. The main page supports guest play with browser storage. Use `npm run build` for the Vinext production bundle and `node public/engine/test.mjs` for the WebAssembly checks. Rebuild the Rust and C++ modules using the instructions inside public/engine.

## Hosting

The production host provides authenticated identity headers, a D1 binding called DB and an R2 binding called BUCKET. Apply the migrations under drizzle before enabling account saves. Use a trusted authentication gateway that strips client-supplied identity headers. A generic static host cannot run the account API. The speaking lab lives at /practice.

Lesson XP is earned once per unit. Successful card recall changes the review date. Guest progress stays in the browser. The speech checks use transcript rules and local audio measurements. The game rival follows deterministic rules.
