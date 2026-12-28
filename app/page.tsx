"use client";
import { useState, useEffect } from "react";
import { Moon, Sun, Flame, LockKeyhole, Check, AudioLines } from "lucide-react";
import {
  loadEngine,
  lessons,
  fresh,
  streak,
  cardsFor,
  dbLocal,
  rateCard,
  type Game,
  type Engine,
  type Run,
  type Unit,
} from "@/lib/game";
import {
  loadAccount,
  saveToAccount,
  unsentLessons,
  keepUnsent,
  dropUnsent,
} from "@/lib/account";
import { yerevanDate, lessonFor } from "@/lib/practice";
import { review } from "@/lib/feedback";
import { Voice, Timer } from "./voice";
import "./journey.css";
const tabs = ["Journey", "Flashcards", "Progress", "Hero"];
const heroes = ["explorer", "guide", "storyteller"] as const;
const themes = ["Amber", "Jade", "Violet"] as const;
const art = (id: string) => "/art/" + id + ".webp";
function Meter({
  n,
  total,
  label,
}: {
  n: number;
  total: number;
  label: string;
}) {
  return <progress aria-label={label} value={n} max={total} />;
}
function Audio({ src }: { src: string }) {
  const [slow, setSlow] = useState(false);
  return (
    <div className="sound">
      <audio
        controls
        preload="metadata"
        src={src}
        onPlay={(e) => (e.currentTarget.playbackRate = slow ? 0.8 : 1)}
      />
      <button
        onClick={(e) => {
          const el = e.currentTarget.previousElementSibling as HTMLAudioElement;
          el.playbackRate = slow ? 1 : 0.8;
          setSlow(!slow);
        }}
        aria-label="Playback speed"
      >
        {slow ? "0.8×" : "1×"}
      </button>
    </div>
  );
}
function Playback({ run, account }: { run: Run; account: boolean }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true,
      url = "";
    if (account) setSrc("/api/audio?id=" + run.id);
    else
      dbLocal<Blob>(run.id).then((blob) => {
        if (alive && blob) {
          url = URL.createObjectURL(blob);
          setSrc(url);
        }
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [run.id, account]);
  return src ? (
    run.media === "video" ? (
      <video controls playsInline src={src} />
    ) : (
      <audio controls src={src} />
    )
  ) : null;
}
function Coach({ text, u }: { text: string; u: Unit }) {
  const notes = review(text, lessonFor(1), u.id === 1 ? 1 : 2, false).filter(
    (n) => n.tag,
  );
  return (
    <div className="coach">
      <b>Check your answer</b>
      {notes.map((n, i) => (
        <p key={i}>
          <del>{n.original}</del> · <strong>{n.corrected}</strong> {n.advice}
        </p>
      ))}
      <p>{u.contrast}</p>
      <p>
        {text.split(/\s+/).length < 18
          ? "Develop your point with a reason and one specific example."
          : "Repeat your strongest point first, then give a concrete result."}
      </p>
      <p>
        Try saying “{u.cards[0].example}” aloud. Compare your stress and pauses
        with the model.
      </p>
      <Audio src={"/audio/lesson-" + u.id + "-card-0.mp3"} />
    </div>
  );
}
async function analyze(blob: Blob | null, seconds: number) {
  if (!blob) return { seconds: 0, quiet: -1 };
  let ctx: AudioContext | undefined;
  try {
    ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const signal = decoded.getChannelData(0),
      size = Math.round(decoded.sampleRate * 0.05);
    let quiet = 0,
      total = 0;
    for (let i = 0; i < signal.length; i += size) {
      let power = 0;
      for (let j = i; j < Math.min(i + size, signal.length); j += 4)
        power += signal[j] ** 2;
      if (Math.sqrt((power * 4) / size) < 0.014) quiet++;
      total++;
    }
    return {
      seconds: Math.round(decoded.duration * 10) / 10,
      quiet: Math.round((100 * quiet) / total),
    };
  } catch {
    return { seconds, quiet: -1 };
  } finally {
    await ctx?.close();
  }
}
function Quest({
  u,
  engine,
  level,
  hero,
  save,
  busy,
}: {
  u: Unit;
  engine: Engine;
  level: number;
  hero: string;
  save: (r: Run, b: Blob | null) => Promise<void>;
  busy: boolean;
}) {
  const [step, setStep] = useState(0),
    [chosen, choose] = useState(-1),
    [order, arrange] = useState<number[]>([]),
    [errors, setErrors] = useState<string[]>([]),
    [note, setNote] = useState(""),
    [text, write] = useState(""),
    [blob, record] = useState<Blob | null>(null),
    [duration, time] = useState(0),
    [round, turn] = useState(0),
    [correct, mark] = useState(false),
    [misses, miss] = useState(0),
    [id] = useState(() => crypto.randomUUID());
  const missed = (s: string) =>
    setErrors((old) => Array.from(new Set([...old, s])));
  const next = () => {
    setStep(step + 1);
    setNote("");
    mark(false);
    window.scrollTo(0, 0);
  };
  const words = order.map((i) => u.build[i]).join(" ");
  const [pool] = useState(() =>
    u.build
      .map((_, i) => i)
      .reverse()
      .sort(() => Math.random() - 0.5),
  );
  const tier = engine.rival_tier(level, round, misses),
    move = engine.rival_move(round, round, misses);
  const pair = u.contrast.match(/“([^”]+)” → “([^”]+)”/);
  const card = u.cards[(tier - 1) % 4];
  const prompts = [
    {
      q: "Which sentence is natural here?",
      a: pair![2],
      b: pair![1],
      why: u.contrast,
    },
    {
      q: card.front,
      a: card.back,
      b: u.cards[tier % 4].back,
      why: card.example,
    },
    {
      q: "Which version matches the recording?",
      a: u.choices[u.correct],
      b: u.choices[(u.correct + 1) % 3],
      why: u.explain,
    },
  ];
  const challenge = prompts[round];
  const [seed] = useState(() => Math.floor(Math.random() * 2));
  const options =
    (seed + round + misses) % 2
      ? [challenge.b, challenge.a]
      : [challenge.a, challenge.b];
  return (
    <article className="panel play">
      <div className="split">
        <b>
          Lesson {u.id} · {u.topic}
        </b>
        <span>{step + 1} / 5</span>
      </div>
      <Meter label="Lesson progress" n={step + 1} total={5} />
      {step === 0 && (
        <>
          <h1>Listen for the meaning</h1>
          <p>{u.brief}</p>
          <Audio src={"/audio/lesson-" + u.id + ".mp3"} />
          <h3>What did the speaker mean?</h3>
          {u.choices.map((a, i) => (
            <button
              className={
                "choice " +
                (chosen === i ? (i === u.correct ? "good" : "bad") : "")
              }
              key={i}
              disabled={chosen === u.correct}
              onClick={() => {
                choose(i);
                if (i !== u.correct) missed("Listening");
              }}
            >
              {a}
            </button>
          ))}
          {chosen >= 0 && (
            <p role="status">
              {chosen === u.correct
                ? u.explain
                : "Listen again. Check the sequence of events and who did what."}
            </p>
          )}
          <details>
            <summary>Transcript and Armenian help</summary>
            <p>{u.listen}</p>
            <p lang="hy">{u.hy}</p>
          </details>
          {chosen === u.correct && (
            <button className="gold" onClick={next}>
              Build a sentence
            </button>
          )}
        </>
      )}
      {step === 1 && (
        <>
          <h1>Put the words in order</h1>
          <p>
            Tap each phrase, then check the sentence. Tap a chosen phrase to
            remove it.
          </p>
          <div className="tray">
            {order.map((i) => (
              <button
                key={i}
                onClick={() => {
                  arrange(order.filter((j) => j !== i));
                  mark(false);
                  setNote("");
                }}
              >
                {u.build[i]}
              </button>
            ))}
          </div>
          <div className="row">
            {pool
              .filter((i) => !order.includes(i))
              .map((i) => (
                <button key={i} onClick={() => arrange([...order, i])}>
                  {u.build[i]}
                </button>
              ))}
          </div>
          <p role="status">{note}</p>
          {correct ? (
            <button className="gold" onClick={next}>
              Enter the duel
            </button>
          ) : (
            <button
              className="gold"
              disabled={order.length !== pool.length}
              onClick={() => {
                if (words === u.build.join(" ")) {
                  mark(true);
                  setNote("Correct. " + u.contrast);
                } else {
                  missed("Sentence order");
                  arrange([]);
                  setNote("Try the model order. " + u.build.join(" "));
                }
              }}
            >
              Check sentence
            </button>
          )}
        </>
      )}
      {step === 2 && (
        <>
          <div className="duel">
            <img src={art(hero)} alt="Your hero" />
            <div>
              <b>Round {round + 1} of 3</b>
              <p>Archivist · Tier {tier}</p>
            </div>
            <img src={art("archivist")} alt="Clockwork Archivist" />
          </div>
          <h2>
            {move === 3
              ? "Repair your answer"
              : round === 0
                ? "Spot the mistake"
                : round === 1
                  ? "Match the meaning"
                  : "Recall the story"}
          </h2>
          {round === 2 && <Audio src={"/audio/lesson-" + u.id + ".mp3"} />}
          <p>{challenge.q}</p>
          {options.map((o) => (
            <button
              className="choice"
              disabled={correct}
              key={o}
              onClick={() => {
                if (o === challenge.a) {
                  mark(true);
                  setNote("Point won. " + challenge.why);
                } else {
                  miss(misses + 1);
                  missed([u.topic, "Vocabulary", "Listening"][round]);
                  setNote("The Archivist blocks your move. " + challenge.why);
                }
              }}
            >
              {o}
            </button>
          ))}
          <p role="status">{note}</p>
          {correct && (
            <button
              className="gold"
              onClick={() => {
                if (round === 2) next();
                else {
                  turn(round + 1);
                  miss(0);
                  mark(false);
                  setNote("");
                }
              }}
            >
              {round === 2 ? "Victory · Speak now" : "Next round"}
            </button>
          )}
        </>
      )}
      {step === 3 && (
        <>
          <h1>Tell it in your own words</h1>
          <p>{u.speak}</p>
          <Timer prep={15} duration={60} />
          <Voice
            video
            audio={blob}
            onAudio={(b, t) => {
              record(b);
              time(t ?? 0);
            }}
            onDictate={(s) =>
              write((old) => (old + " " + s).trim().slice(0, 5000))
            }
          />
          <label>
            Your spoken answer
            <textarea
              rows={5}
              value={text}
              placeholder="Dictate or type what you said. Recording and dictation work separately."
              onChange={(e) => write(e.target.value)}
              maxLength={5000}
            />
          </label>
          <p>
            Use at least five words and 12 characters. Attachments are optional.
          </p>
          <button
            className="gold"
            disabled={
              text.trim().length < 12 || text.trim().split(/\s+/).length < 5
            }
            onClick={next}
          >
            Review my answer
          </button>
        </>
      )}
      {step === 4 && (
        <>
          <h1>One more take</h1>
          <blockquote>{text}</blockquote>
          <Coach text={text} u={u} />
          <button onClick={() => setStep(3)}>Revise answer</button>
          <h3>Follow-up practice</h3>
          {u.follow.map((q) => (
            <p key={q}>{q}</p>
          ))}
          <p>{u.exam}</p>
          <Timer prep={15} duration={u.exam.includes("45") ? 45 : 90} />
          <button
            disabled={busy}
            className="gold"
            onClick={async () => {
              await save(
                {
                  id,
                  date: yerevanDate(),
                  unit: u.id,
                  text,
                  errors,
                  media: blob
                    ? blob.type.startsWith("video")
                      ? "video"
                      : "audio"
                    : "none",
                  ...(await analyze(blob, duration)),
                },
                blob,
              );
            }}
          >
            Finish and save lesson
          </button>
        </>
      )}
    </article>
  );
}
export default function Home() {
  const [tab, view] = useState("Journey"),
    [game, setGame] = useState<Game>(fresh),
    [engine, eng] = useState<Engine>(),
    [account, sign] = useState(false),
    [rev, revision] = useState(0),
    [ready, loaded] = useState(false),
    [busy, lock] = useState(false),
    [err, error] = useState(""),
    [dark, theme] = useState(true),
    [unit, select] = useState<Unit>(),
    [flip, show] = useState(false),
    [position, index] = useState(0),
    [notice, tell] = useState(""),
    [guest, local] = useState<Game>(),
    [guestMode, switchGuest] = useState(false),
    [cloudDown, setCloudDown] = useState(false),
    [unsent, setUnsent] = useState<Run[]>([]);
  useEffect(() => {
    theme(localStorage.getItem("theme") !== "light");
    Promise.all([
      loadEngine(),
      loadAccount(),
      dbLocal<Game>("game").catch(() => undefined),
      unsentLessons().catch(() => []),
    ])
      .then(([e, saved, g, waiting]) => {
        eng(e);
        local(g);
        setUnsent(waiting);
        if (typeof saved === "object") {
          sign(true);
          revision(saved.revision);
          setGame(saved.state.game ?? fresh);
        } else {
          // Practice must not depend on the account service. When it fails,
          // play continues with this browser's own progress.
          setGame(g ?? fresh);
          setCloudDown(saved === "unavailable");
        }
        loaded(true);
      })
      .catch(() => error("Could not load your game. Reload to retry."));
  }, []);
  const passed = new Set(game.runs.map((r) => r.unit)),
    xp =
      passed.size * 100 +
      Object.values(game.cards).filter((c) => c.count > 0).length * 5;
  const level = engine?.level_for_xp(xp) ?? 1,
    lower = engine?.level_floor_xp(xp) ?? 0,
    upper = engine?.next_level_xp(xp) ?? 100;
  const current = lessons.find((u) => !passed.has(u.id)) ?? lessons[11];
  const cards = cardsFor(game),
    due = cards.filter((c) => (game.cards[c.key]?.due ?? "") <= yerevanDate()),
    deck = due.length ? due : cards,
    card = deck[position % deck.length];
  function go(t: string) {
    view(t);
    tell("");
    show(false);
    index(0);
    window.scrollTo(0, 0);
  }
  function start(u: Unit) {
    select(u);
    go("Lesson");
  }
  async function save(
    change: (current: Game) => Game,
    run?: Run,
    blob?: Blob | null,
  ) {
    if (busy || !ready) return false;
    lock(true);
    error("");
    try {
      if (account && !guestMode) {
        const data = await saveToAccount(
          { game, revision: rev },
          change,
          run,
          blob,
        );
        revision(data.revision);
        setGame(data.state.game!);
      } else {
        const next = change(game);
        if (run && blob) await dbLocal(run.id, blob);
        if (run && cloudDown) await keepUnsent(run);
        await dbLocal("game", next);
        setGame(next);
        local(next);
      }
      return true;
    } catch (e) {
      error(
        e instanceof Error
          ? e.message
          : "Save failed. Check available storage.",
      );
      return false;
    } finally {
      lock(false);
    }
  }
  async function sendUnsent() {
    if (busy) return;
    lock(true);
    error("");
    try {
      let current = { game, revision: rev };
      for (const run of unsent) {
        const blob =
          run.media === "none" ? undefined : await dbLocal<Blob>(run.id);
        const data = await saveToAccount(
          current,
          (g) => g,
          blob ? run : { ...run, media: "none" },
          blob,
        );
        current = { game: data.state.game!, revision: data.revision };
        revision(current.revision);
        setGame(current.game);
        setUnsent(await dropUnsent([run.id]));
      }
      tell("Your lessons are now in your account.");
    } catch (e) {
      error(e instanceof Error ? e.message : "Could not save. Try again.");
    } finally {
      lock(false);
    }
  }
  return (
    <div className={"journey " + (dark ? "night" : "light") + " " + game.color}>
      <header>
        <div className="qwrap bar">
          <button className="brandq" onClick={() => go("Journey")}>
            <AudioLines />
            Speaking Studio
          </button>
          <nav>
            {tabs.map((t) => (
              <button
                key={t}
                aria-current={tab === t ? "page" : undefined}
                onClick={() => go(t)}
              >
                {t}
              </button>
            ))}
          </nav>
          <button
            className="theme"
            aria-label={dark ? "Light theme" : "Dark theme"}
            onClick={() => {
              theme(!dark);
              localStorage.setItem("theme", dark ? "light" : "dark");
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          {account ? (
            <a href="/signout-with-chatgpt?return_to=%2F" target="_top">
              Sign out
            </a>
          ) : (
            <a href="/signin-with-chatgpt?return_to=%2F" target="_top">
              Sign in
            </a>
          )}
        </div>
      </header>
      <main className="qwrap">
        {err && (
          <p className="panel alert" role="alert">
            {err} <button onClick={() => location.reload()}>Reload</button>
          </p>
        )}
        {cloudDown && (
          <p className="panel" role="status">
            Your account could not be loaded, so you see this browser’s progress.
            You can keep practising. Lessons you finish now can be added to your
            account when it is back. Flashcard reviews stay in this browser.{" "}
            <button onClick={() => location.reload()}>Try again</button>
          </p>
        )}
        {account && !guestMode && unsent.length > 0 && (
          <p className="panel" role="status">
            {unsent.length === 1
              ? "1 lesson was finished here while the account was unavailable. "
              : unsent.length +
                " lessons were finished here while the account was unavailable. "}
            If they are yours, add them to your account. They will count for
            today.{" "}
            <button disabled={busy} onClick={sendUnsent}>
              Add to my account
            </button>{" "}
            <button
              disabled={busy}
              onClick={async () =>
                setUnsent(await dropUnsent(unsent.map((r) => r.id)))
              }
            >
              Not mine
            </button>
          </p>
        )}
        {notice && (
          <p className="panel" role="status">
            {notice}
          </p>
        )}
        {tab === "Journey" && (
          <>
            <section className="vista">
              <div>
                <span className="eyebrow">
                  Lesson {current.id} · {current.band} · {current.topic}
                </span>
                <h1>{current.title}</h1>
                <p>{current.brief}</p>
                <div className="row">
                  <button
                    className="gold"
                    disabled={!ready}
                    onClick={() => start(current)}
                  >
                    {passed.size === 12
                      ? "Replay lesson"
                      : passed.size
                        ? "Continue journey"
                        : "Start lesson"}
                  </button>
                  15–20 min
                </div>
              </div>
            </section>
            <section className="stats">
              <button className="portrait" onClick={() => go("Hero")}>
                <img src={art(game.hero)} alt="" />
                <span>
                  {game.name}
                  <small>Level {level}</small>
                </span>
              </button>
              <div>
                <div className="split">
                  <b>{xp} XP</b>
                  <small>
                    {upper - xp} XP to level {level + 1}
                  </small>
                </div>
                <Meter
                  label="Hero experience"
                  n={xp - lower}
                  total={upper - lower}
                />
              </div>
              <b>
                <Flame size={19} /> {streak(game.runs)} day streak
              </b>
              <button onClick={() => go("Flashcards")}>
                {due.length} cards due
              </button>
            </section>
            <div className="split">
              <h2>Learning roadmap</h2>
              <span>{passed.size} of 12 passed</span>
            </div>
            <div className="map">
              {lessons.map((u) => (
                <button
                  key={u.id}
                  className={current.id === u.id ? "now" : ""}
                  disabled={!ready || u.id > current.id}
                  onClick={() => start(u)}
                >
                  <i>
                    {passed.has(u.id) ? (
                      <Check />
                    ) : u.id > current.id ? (
                      <LockKeyhole size={16} />
                    ) : (
                      u.id
                    )}
                  </i>
                  <span>
                    <small>
                      {u.band} · {u.topic}
                    </small>
                    {u.title}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        {unit && engine && (
          <div hidden={tab !== "Lesson"}>
            <Quest
              key={unit.id}
              u={unit}
              hero={game.hero}
              engine={engine}
              level={level}
              busy={busy}
              save={async (r, b) => {
                if (
                  await save((g) => ({ ...g, runs: [...g.runs, r] }), r, b)
                ) {
                  select(undefined);
                  go("Progress");
                  tell(
                    passed.has(r.unit)
                      ? "Practice saved."
                      : "Lesson passed! +100 XP · " +
                          (xp + 100 >= upper
                            ? "Level up!"
                            : "Next challenge unlocked."),
                  );
                }
              }}
            />
          </div>
        )}
        {tab === "Flashcards" && (
          <section className="panel play">
            <div className="split">
              <h2>Flashcards</h2>
              <span>{due.length ? due.length + " due" : "All caught up"}</span>
            </div>
            <p>Recall the meaning, then say your own example.</p>
            <button className="face" onClick={() => show(!flip)}>
              {flip ? card.back : card.front}
              <small>{flip ? "Show prompt" : "Reveal answer"}</small>
            </button>
            {flip && (
              <>
                <p>{card.example}</p>
                <Audio src={card.audio} />
                <div className="row">
                  {["Again", "Hard", "Got it", "Easy"].map((label, i) => (
                    <button
                      key={label}
                      disabled={busy || !ready}
                      onClick={async () => {
                        const today = yerevanDate(),
                          result = rateCard(
                            game.cards[card.key],
                            i,
                            today,
                            engine!.review_days,
                          ),
                          days = result.days;
                        if (
                          !result.scheduled ||
                          (await save((g) => ({
                            ...g,
                            cards: {
                              ...g.cards,
                              [card.key]: rateCard(
                                g.cards[card.key],
                                i,
                                today,
                                engine!.review_days,
                              ).card,
                            },
                          })))
                        ) {
                          index(days && due.length ? 0 : position + 1);
                          show(false);
                          tell(
                            !result.scheduled
                              ? "Extra practice. This card stays scheduled for " +
                                  result.card.due +
                                  "."
                              : days
                              ? "Next review in " +
                                  days +
                                  " day" +
                                  (days === 1 ? "" : "s") +
                                  "."
                              : "This card will return in this session.",
                          );
                        }
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p>
              Earn 5 mastery XP per remembered card. “Again” puts it back in
              practice.
            </p>
          </section>
        )}
        {tab === "Hero" && (
          <form
            className="panel play"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              if (
                await save((g) => ({
                  ...g,
                  name: String(data.get("name")).trim() || "Explorer",
                  hero: data.get("hero") as Game["hero"],
                  color: data.get("color") as Game["color"],
                }))
              ) {
                go("Journey");
                tell("Hero saved.");
              }
            }}
          >
            <h1>Choose your hero</h1>
            <div className="heroes">
              {heroes.map((h) => (
                <label key={h}>
                  <img src={art(h)} alt="" />
                  <input
                    type="radio"
                    name="hero"
                    value={h}
                    defaultChecked={game.hero === h}
                  />
                  {h}
                </label>
              ))}
            </div>
            <label>
              Hero name{" "}
              <input name="name" maxLength={26} defaultValue={game.name} />
            </label>
            <div className="row">
              {themes.map((c) => (
                <label key={c}>
                  <input
                    type="radio"
                    name="color"
                    value={c}
                    defaultChecked={game.color === c}
                  />
                  {c}
                </label>
              ))}
            </div>
            <button className="gold" disabled={busy || !ready}>
              Save hero
            </button>
          </form>
        )}
        {tab === "Progress" && (
          <section className="panel play">
            <h1>Progress journal</h1>
            <p>
              Level {level} · {xp} XP · {passed.size}{" "}
              {passed.size === 1 ? "lesson" : "lessons"} passed ·{" "}
              {streak(game.runs)} day streak
            </p>
            <Meter label="Course passed" n={passed.size} total={12} />
            <p>
              Pass listening, sentence order and three duel rounds, then save
              your speaking response. Each new lesson earns 100 XP.
            </p>
            <button
              className="gold"
              disabled={!ready}
              onClick={() => start(current)}
            >
              Practice {current.topic}
            </button>
            <h2>Review priorities</h2>
            {[...new Set(game.runs.flatMap((r) => r.errors))].map((s) => (
              <p key={s}>
                {s} · {game.runs.filter((r) => r.errors.includes(s)).length}{" "}
                {game.runs.filter((r) => r.errors.includes(s)).length === 1
                  ? "attempt"
                  : "attempts"}{" "}
                with a mistake
              </p>
            ))}
            <button onClick={() => go("Flashcards")}>Practice due cards</button>
            <h2>Speaking history</h2>
            {!game.runs.length && (
              <p>Your first saved answer sets your baseline.</p>
            )}
            {game.runs.length > 0 && (
              <p>
                Compare your recordings over time. Pace uses your transcript and
                clip length. Quiet time estimates low volume, including pauses.
              </p>
            )}
            {game.runs
              .slice()
              .reverse()
              .map((r) => (
                <details key={r.id}>
                  <summary>
                    {r.date} · {lessons[r.unit - 1].title} · {r.errors.length}{" "}
                    {r.errors.length === 1 ? "area" : "areas"} to retry
                  </summary>
                  <p>{r.text}</p>
                  {r.media !== "none" && (
                    <Playback run={r} account={account && !guestMode} />
                  )}
                  {r.seconds > 0 && (
                    <p>
                      {r.seconds}s ·{" "}
                      {Math.round(
                        (r.text.trim().split(/\s+/).length * 60) / r.seconds,
                      )}{" "}
                      words/min {r.quiet >= 0 && " · " + r.quiet + "% quiet"}
                    </p>
                  )}
                  <Coach text={r.text} u={lessons[r.unit - 1]} />
                  <p>Homework · {lessons[r.unit - 1].follow[0]}</p>
                </details>
              ))}
          </section>
        )}
        <footer>
          <span>
            {account && !guestMode
              ? "Saved to your account"
              : "Guest · Saved in this browser"}
          </span>
          {account && guest && (
            <button
              onClick={() => {
                if (guestMode) location.reload();
                else {
                  setGame(guest);
                  switchGuest(true);
                  select(undefined);
                  go("Journey");
                }
              }}
            >
              {guestMode ? "Return to account" : "Open guest progress"}
            </button>
          )}
          {account ? (
            <a href="/practice">Speaking lab · Homework & attendance</a>
          ) : (
            <a href="/signin-with-chatgpt?return_to=%2F" target="_top">
              Sign in for cloud saves
            </a>
          )}
        </footer>
      </main>
    </div>
  );
}
