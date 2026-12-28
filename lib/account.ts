import { dbLocal, fresh, type Game, type Run } from "./game";
import type { Snapshot } from "./practice";

export type Progress = { game: Game; revision: number };

export async function loadAccount(): Promise<
  Snapshot | "guest" | "unavailable"
> {
  try {
    const r = await fetch("/api/studio", { cache: "no-store" });
    if (r.status === 401) return "guest";
    return r.ok ? ((await r.json()) as Snapshot) : "unavailable";
  } catch {
    return "unavailable";
  }
}

/**
 * Saves one lesson (`run`) or one profile edit (`change`) and returns the new
 * account state. `change` describes the edit instead of its result, so it can be
 * applied again to newer progress when another tab or device saved first. It may
 * run twice, so it must not modify anything. Lesson ids make retries safe: the
 * server stores each id once.
 */
export async function saveToAccount(
  current: Progress,
  change: (game: Game) => Game,
  run?: Run,
  blob?: Blob | null,
): Promise<Snapshot> {
  const post = (base: Game, revision: number) => {
    const action = run
      ? { type: "quest", run, revision }
      : {
          type: "profile",
          profile: { ...change(base), runs: undefined },
          revision,
        };
    const form = new FormData();
    form.set("action", JSON.stringify(action));
    if (blob) form.set("audio", blob, "take");
    return fetch("/api/studio", { method: "POST", body: form });
  };
  let r = await post(current.game, current.revision);
  if (r.status === 409) {
    const latest = await loadAccount();
    if (typeof latest !== "object")
      throw Error("Could not reach your account. Try again.");
    r = await post(latest.state.game ?? fresh, latest.revision);
  }
  const data = (await r.json().catch(() => ({}))) as Snapshot & {
    error?: string;
  };
  if (!r.ok) throw Error(data.error ?? "Could not save. Try again.");
  return data;
}

// Lessons finished while the account was unreachable wait here. They are sent
// only when the learner asks, because someone else may use the same browser.
export const unsentLessons = async () => (await dbLocal<Run[]>("unsent")) ?? [];

export async function keepUnsent(run: Run) {
  const waiting = await unsentLessons();
  if (!waiting.some((r) => r.id === run.id))
    await dbLocal("unsent", [...waiting, run]);
}

export async function dropUnsent(ids: string[]) {
  const left = (await unsentLessons()).filter((r) => !ids.includes(r.id));
  await dbLocal("unsent", left);
  return left;
}
