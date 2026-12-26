# Native learning engine

The browser loads two freestanding WebAssembly modules without runtime imports.
Both binaries ship with their source so a deployment can serve the verified artifacts directly.

## Build and test

Install Rust 1.88 with the `wasm32-unknown-unknown` target and LLVM Clang/LLD 19.
Node.js runs the artifact-level tests.

```sh
rustup toolchain install 1.88.0 --target wasm32-unknown-unknown
RUSTUP_TOOLCHAIN=1.88.0 CXX=clang++-19 ./build.sh
```

Set `RUSTC` or `CXX` to select a compiler executable. With the binaries already present,
`node test.mjs` checks progression thresholds, review intervals, adaptive moves and difficulty bounds.

## Runtime contract

All function arguments and return values are signed 32-bit integers.

| Module | Export | Meaning |
| --- | --- | --- |
| progression.wasm | level_for_xp(xp) | Hero level, starting at 1 |
| progression.wasm | level_floor_xp(xp) | Cumulative XP at the start of the current level |
| progression.wasm | next_level_xp(xp) | Cumulative XP at the start of the next level |
| progression.wasm | review_days(successfulReviews, rating) | Whole days until review. Pass the successful review count before this attempt. Ratings are 0 again, 1 hard, 2 good, 3 easy. A result of zero means review again in this session. |
| rival.wasm | rival_move(round, consecutiveCorrect, misses) | Move for the next round. Values are 0 listen, 1 assemble, 2 speak, 3 repair. Round indexes start at zero. A current miss prioritizes repair. |
| rival.wasm | rival_tier(heroLevel, consecutiveCorrect, misses) | Recommended challenge tier from 1 through 5 |
