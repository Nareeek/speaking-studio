import { env } from "cloudflare:workers";
import { loadStudio, respond, studioUser } from "@/lib/studio-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await studioUser(request);
  if (!userId)
    return respond({ error: "Sign in to play your recordings." }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-f0-9-]{36}$/.test(id))
    return respond({ error: "Recording not found." }, 404);
  const { state } = await loadStudio(userId);
  const quest = state.game?.runs.some((r) => r.id === id && r.media !== "none");
  if (
    !quest &&
    !state.records.some((record) =>
      record.answers.some((answer) => answer.id === id && answer.audio),
    )
  )
    return respond({ error: "Recording not found." }, 404);
  const audio = await env.BUCKET?.get(
    quest ? userId + "/quest/" + id : userId + "/" + id,
  );
  if (!audio) return respond({ error: "Recording not found." }, 404);
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  audio.writeHttpMetadata(headers);
  headers.set("Content-Length", String(audio.size));
  return new Response(audio.body, { headers });
}
