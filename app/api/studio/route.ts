import { fresh, profileSchema, runSchema, lessons } from "@/lib/game";
import { lessonFor } from "@/lib/practice";
import { env } from "cloudflare:workers";
import { currentLesson, yerevanDate } from "@/lib/practice";
import { review } from "@/lib/feedback";
import {
  loadStudio,
  respond,
  saveStudio,
  studioUser,
} from "@/lib/studio-server";

export const dynamic = "force-dynamic";
const audioTypes = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
]);
const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9-]{36}$/.test(value);
const message = (error: string, status = 400) => respond({ error }, status);
const textOf = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

export async function GET(request: Request) {
  const userId = await studioUser(request);
  if (!userId) return message("Sign in to access your practice history.", 401);
  return respond(await loadStudio(userId));
}

export async function POST(request: Request) {
  const userId = await studioUser(request);
  if (!userId) return message("Sign in to save your work.", 401);
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return message("Open the Site directly and try again.", 403);
  if (Number(request.headers.get("content-length")) > 16_500_000)
    return message("Keep recordings below 16 MB.", 413);

  let action;
  let audio: File | undefined;
  try {
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      const form = await request.formData();
      action = JSON.parse(textOf(form.get("action")));
      const upload = form.get("audio");
      if (upload instanceof File && upload.size) audio = upload;
    } else action = await request.json();
  } catch {
    return message("The response could not be read. Please try again.");
  }
  if (
    !action ||
    typeof action !== "object" ||
    !Number.isInteger(action.revision)
  )
    return message("Invalid request.");
  const { state, revision } = await loadStudio(userId);
  const record = currentLesson(state);
  const today = yerevanDate();
  let recording: { key: string; file: File } | undefined;

  if (action.type === "profile") {
    const result = profileSchema.safeParse(action.profile);
    if (!result.success)
      return message("Check the hero name and card settings.");
    state.game = { ...result.data, runs: state.game?.runs ?? [] };
  } else if (action.type === "quest") {
    const parsed = runSchema.safeParse(action.run);
    if (!parsed.success) return message("Check your answer and recording.");
    const run = parsed.data;
    state.game ??= { ...fresh, runs: [] };
    if (state.game.runs.some((r) => r.id === run.id))
      return respond({ state, revision });
    if (run.unit > new Set(state.game.runs.map((r) => r.unit)).size + 1)
      return message("Finish the previous lesson first.");
    if (audio) {
      const mime = audio.type.split(";")[0];
      if (
        audio.size > 16000000 ||
        ![
          "audio/webm",
          "audio/ogg",
          "audio/mp4",
          "audio/x-m4a",
          "audio/mpeg",
          "audio/wav",
          "audio/aac",
          "video/webm",
          "video/mp4",
        ].includes(mime) ||
        !mime.startsWith(run.media + "/")
      )
        return message("Use a supported recording below 16 MB.");
      recording = { key: userId + "/quest/" + run.id, file: audio };
    } else if (run.media !== "none") return message("Recording missing.");
    run.date = today;
    state.game.runs.push(run);
    state.attendance = state.attendance.filter((a) => a.date !== today);
    state.attendance.push({
      date: today,
      status: "Present",
      detail: "Journey · " + lessons[run.unit - 1].title,
    });
    if (!state.homework.some((h) => h.day === run.unit)) {
      state.homework.push({
        day: run.unit,
        status: "Due",
        task:
          "Say two examples using " +
          lessons[run.unit - 1].topic +
          ". " +
          lessons[run.unit - 1].follow[0],
      });
    }
  } else if (action.type === "answer") {
    if (!isId(action.id)) return message("Invalid response identifier.");
    if (
      state.records.some((item) =>
        item.answers.some((answer) => answer.id === action.id),
      )
    )
      return respond({ state, revision });
    if (action.day !== record.lesson.day)
      return message(
        "This lesson has already been completed. Your progress was refreshed.",
        409,
      );
    if (![0, 1, 2, 3].includes(action.stage) || ![0, 1].includes(action.follow))
      return message("Choose a speaking activity.");
    const text = textOf(action.text);
    if (text.length > 5000 || text.split(/\s+/).length < 3)
      return message(
        "Add at least three words from your spoken answer, up to 5,000 characters.",
      );
    if (
      audio &&
      (audio.size > 16_000_000 || !audioTypes.has(audio.type.split(";")[0]))
    )
      return message("Use a supported audio file below 16 MB.");
    if (!state.records.includes(record)) state.records.push(record);
    record.answers.push({
      id: action.id,
      stage: action.stage,
      follow: action.follow,
      text,
      date: today,
      notes: review(text, record.lesson, action.stage, !!audio),
      audio: audio ? true : undefined,
      seconds:
        audio &&
        Number.isInteger(action.seconds) &&
        action.seconds > 0 &&
        action.seconds <= 180
          ? action.seconds
          : undefined,
    });
    state.attendance = state.attendance.filter((entry) => entry.date !== today);
    state.attendance.push({
      date: today,
      status: "Present",
      detail: `Day ${record.lesson.day} practice`,
    });
    if (audio) recording = { key: `${userId}/${action.id}`, file: audio };
  } else if (action.type === "complete") {
    if (
      state.records.some(
        (item) => item.lesson.day === action.day && item.completed,
      )
    )
      return respond({ state, revision });
    if (
      record.lesson.day !== action.day ||
      !record.answers.some((answer) => answer.stage === 1)
    )
      return message(
        "Save your main speaking answer and review its feedback before completing the day.",
      );
    record.completed = today;
    state.attendance = state.attendance.filter((entry) => entry.date !== today);
    state.attendance.push({
      date: today,
      status: "Present",
      detail: `Completed Day ${record.lesson.day}`,
    });
    const main = record.answers.filter((answer) => answer.stage === 1).at(-1)!;
    const correction = main.notes.find((note) => note.tag);
    const task = correction
      ? `Spend 3–5 minutes on ${correction.tag!.toLowerCase()}. ${correction.advice} Say two examples, then retry the main prompt.`
      : "Spend 3–5 minutes recording a shorter version of your main answer. Include a specific example and finish with one clear result or takeaway.";
    if (!state.homework.some((h) => h.day === record.lesson.day))
      state.homework.push({ day: record.lesson.day, task, status: "Due" });
  } else if (action.type === "attendance") {
    const date = textOf(action.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today)
      return message("Choose a past date.");
    const parsed = new Date(date + "T12:00:00Z");
    if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date)
      return message("Choose a valid date.");
    const existing = state.attendance.find((entry) => entry.date === date);
    if (action.undo === true && existing?.status === "Absent") {
      state.attendance = state.attendance.filter(
        (entry) => entry.date !== date,
      );
    } else if (action.undo !== true && existing?.status !== "Present") {
      state.attendance = state.attendance.filter(
        (entry) => entry.date !== date,
      );
      state.attendance.push({
        date,
        status: "Absent",
        detail: "Missed check-in",
      });
    } else return message("There is already confirmed practice on this date.");
  } else if (action.type === "homework") {
    const entry = state.homework.find((item) => item.day === action.day);
    const lesson =
      state.records.find((item) => item.lesson.day === action.day)?.lesson ??
      lessonFor(action.day);
    if (!entry || !lesson) return message("Homework was not found.", 404);
    if (action.review === true && entry.status === "Submitted")
      entry.status = "Reviewed";
    else if (entry.status !== "Reviewed") {
      const answer = textOf(action.text);
      if (answer.length < 8 || answer.length > 5000)
        return message("Add your spoken homework transcript.");
      Object.assign(entry, {
        status: "Submitted",
        answer,
        notes: review(answer, lesson, 1, false),
      });
    } else return message("This homework is already reviewed.");
  } else if (action.type === "readback") {
    const answer = state.records
      .flatMap((item) => item.answers)
      .find((item) => item.id === action.id);
    const transcript = textOf(action.text);
    if (!answer || !transcript || transcript.length > 500)
      return message("Read the model sentence and try again.");
    answer.readback = transcript;
  } else if (action.type === "teacher") {
    const answer = state.records
      .flatMap((item) => item.answers)
      .find((item) => item.id === action.id);
    const feedback = textOf(action.text);
    if (!answer || !feedback || feedback.length > 5000)
      return message("Enter feedback of up to 5,000 characters.");
    answer.teacher = feedback;
  } else return message("Unknown action.");

  if (action.revision !== revision)
    return message(
      "Your practice changed in another tab. Progress was refreshed. Try again.",
      409,
    );
  if (recording) {
    if (!env.BUCKET)
      return message(
        "Audio storage is temporarily unavailable. Your draft is still here.",
        503,
      );
    await env.BUCKET.put(recording.key, await recording.file.arrayBuffer(), {
      httpMetadata: { contentType: recording.file.type },
    });
  }
  if (!(await saveStudio(userId, revision, state)))
    return message(
      "Your practice changed in another tab. Progress was refreshed. Try again.",
      409,
    );
  return respond({ state, revision: revision + 1 });
}
