# Current state

Phase 0 audit, 26 December 2026. "Verified" means it was run in Chromium against a local build. The live site can differ.

## Works (verified)

- Guest play: a full lesson with recording, saving, reload and playback.
- Account saving and private playback of recordings, using simulated sign-in.
- All 90 audio clips decode and contain sound.
- Light and dark themes, with no horizontal overflow at 384 px or 1440 px.
- Lessons finished while the account is unavailable can be added to it later. Flashcard reviews from that time stay in the browser.
- The Rust and C++ modules rebuild from source and pass their tests.
- On the live site: `/api/studio` answers 401 to a forged `oai-authenticated-user-id` header, and sign-in redirects to OpenAI's login page.

## Not verified

- A completed sign-in and account saving on the live site.
- A real microphone, dictation, and Android or Windows devices.
- Where the audio clips and artwork came from, and their licences.

## Known defects

| Priority | Defect |
| --- | --- |
| P0 before any other host | The server trusts an identity header, so the app is only safe behind the Sites gateway |
| P1 | Guest progress does not move to an account after sign-in |
| P1 | Reloading during a lesson loses all progress in it. An expired session during a lesson ends the same way |
| P1 | Two guest tabs overwrite each other, so a finished lesson can disappear |
| P1 | A lesson can be passed by guessing: wrong answers have no cost, and the answer is shown after a mistake |
| P1 | Any text of five words passes the speaking step. Nothing checks that the learner spoke |
| P1 | Grammar feedback is 14 patterns and misses most mistakes. It still marks some correct sentences wrong, such as "He and she don't agree" |
| P1 | No way to delete recordings or an account, or to export data |
| P1 | Recording and dictation cannot run together, so a learner has to say the answer twice or type it |
| P2 | All progress is one JSON document. D1 limits a row to 2 MB |
| P2 | A recording is stored before the progress row, so a failed save can leave an unused file in R2 |
| P2 | Two separate lesson systems (`/` and `/practice`) with separate progress |
| P2 | No rate limits, storage quotas or security headers |
| P2 | Dates always use Yerevan time |
| P2 | About 60 unused interface components and several unused dependencies |
| P2 | `npm run lint` reports 7 errors, so CI does not run it yet |
| P2 | `npm audit` still reports advisories in Next.js, Vite, vinext, Zod and build tools |

## Next

1. Resume an unfinished lesson after a reload.
2. Move guest progress into an account at first sign-in.
3. Require real evidence before a lesson counts as passed, and bring missed items back later.
4. Capture speech once, for both the recording and the transcript.
