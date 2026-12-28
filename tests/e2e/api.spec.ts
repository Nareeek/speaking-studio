import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

const origin = "http://127.0.0.1:8787";
const as = (user: string, extra: Record<string, string> = {}) => ({
  "oai-authenticated-user-id": user,
  origin,
  ...extra,
});
// Requests that are refused before the server reads them carry no body here. An
// unread body makes the local Wrangler proxy answer the next POST with a 503.
const lesson = (id: string, media = "none") => ({
  type: "quest",
  revision: 0,
  run: {
    id,
    unit: 1,
    date: "2026-01-01",
    text: "Yesterday I fixed the form because it was slow",
    errors: [],
    seconds: 1,
    quiet: 0,
    media,
  },
});
const read = async (request: APIRequestContext, user: string) =>
  (await request.get("/api/studio", { headers: as(user) })).json();

test("requests without an identity are refused", async ({ request }) => {
  expect((await request.get("/api/studio")).status()).toBe(401);
  expect((await request.get("/api/audio?id=" + randomUUID())).status()).toBe(401);
  const save = await request.post("/api/studio", { headers: { origin } });
  expect(save.status()).toBe(401);
});

test("one user cannot see another user's progress or recording", async ({ request }) => {
  const [owner, stranger, id] = [randomUUID(), randomUUID(), randomUUID()];
  const sound = Buffer.from("invented recording");
  const save = await request.post("/api/studio", {
    headers: as(owner),
    multipart: {
      action: JSON.stringify(lesson(id, "audio")),
      audio: { name: "take", mimeType: "audio/webm", buffer: sound },
    },
  });
  expect(save.status()).toBe(200);

  const mine = await request.get("/api/audio?id=" + id, { headers: as(owner) });
  expect(await mine.body()).toEqual(sound);
  const theirs = await request.get("/api/audio?id=" + id, { headers: as(stranger) });
  expect(theirs.status()).toBe(404);
  expect(await read(request, stranger)).toMatchObject({ revision: 0 });
  expect((await read(request, stranger)).state.game).toBeUndefined();
});

test("a save based on old progress is rejected and changes nothing", async ({ request }) => {
  const user = randomUUID();
  const first = await request.post("/api/studio", { headers: as(user), data: lesson(randomUUID()) });
  expect(first.status()).toBe(200);
  const before = await read(request, user);
  const stale = await request.post("/api/studio", { headers: as(user), data: lesson(randomUUID()) });
  expect(stale.status()).toBe(409);
  expect(await read(request, user)).toEqual(before);
});

test("sending the same lesson twice stores it once", async ({ request }) => {
  const [user, id] = [randomUUID(), randomUUID()];
  for (let i = 0; i < 2; i++) {
    const save = await request.post("/api/studio", { headers: as(user), data: lesson(id) });
    expect(save.status()).toBe(200);
  }
  expect((await read(request, user)).state.game.runs).toHaveLength(1);
});

test("other sites cannot save on a learner's behalf", async ({ request }) => {
  const user = randomUUID();
  for (const headers of [
    as(user, { origin: "https://example.com" }),
    as(user, { "sec-fetch-site": "cross-site" }),
  ]) {
    const save = await request.post("/api/studio", { headers });
    expect(save.status()).toBe(403);
  }
  expect((await read(request, user)).revision).toBe(0);
});
