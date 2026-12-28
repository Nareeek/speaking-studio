import { env } from "cloudflare:workers";
import { initialState, type Snapshot, type StudioState } from "./practice";

export async function studioUser(request: Request) {
  const userId = request.headers.get("oai-authenticated-user-id");
  if (userId) return userId;

  return null;
}

export async function loadStudio(userId: string): Promise<Snapshot> {
  if (!env.DB) throw new Error("Missing DB");
  const row = await env.DB.prepare("SELECT revision, state FROM studios WHERE user_id = ?").bind(userId).first<{ revision: number; state: string }>();
  return row ? { revision: row.revision, state: JSON.parse(row.state) } : { revision: 0, state: initialState() };
}

export async function saveStudio(userId: string, revision: number, state: StudioState) {
  if (!env.DB) throw new Error("Missing DB");
  const data = JSON.stringify(state);
  const mutation = revision === 0
    ? env.DB.prepare("INSERT INTO studios (user_id, revision, state) VALUES (?, 1, ?) ON CONFLICT(user_id) DO NOTHING").bind(userId, data)
    : env.DB.prepare("UPDATE studios SET revision = revision + 1, state = ? WHERE user_id = ? AND revision = ?").bind(data, userId, revision);
  const result = await mutation.run();
  return !!result.meta.changes;
}

export const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
