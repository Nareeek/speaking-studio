#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${RUSTC:=rustc}"
: "${CXX:=clang++}"
"$RUSTC" --edition=2021 --crate-name progression --crate-type cdylib \
  --target wasm32-unknown-unknown -C opt-level=z -C panic=abort -C strip=symbols \
  -C link-arg=-zstack-size=16384 progression.rs -o progression.wasm
"$CXX" --target=wasm32-unknown-unknown -std=c++17 -Oz -ffreestanding \
  -fno-exceptions -fno-rtti -nostdlib -Wl,--no-entry -Wl,--strip-all \
  -Wl,-z,stack-size=16384 -Wl,--export=rival_move -Wl,--export=rival_tier \
  rival.cpp -o rival.wasm
node test.mjs
