"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioLines, BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Check, ChevronDown, CircleCheck, Clock3,
  ClipboardList, History, LayoutGrid, Mic, MessageCircle, Play, Timer as TimerIcon,
} from "lucide-react";
import {
  armenian, currentLesson, dateLabel, initialState, recurring, stagePrompt, stages, yerevanDate,
  type Answer, type Lesson, type Note, type Snapshot, type StudioState,
} from "@/lib/practice";
import { ReadBack, Speak, Timer, Voice } from "./voice";

type View = "Today" | "History" | "Progress" | "Homework";
const navigation = [
  { page: "Today", icon: LayoutGrid }, { page: "History", icon: History },
  { page: "Progress", icon: ChartNoAxesColumnIncreasing }, { page: "Homework", icon: ClipboardList },
] as const;
const stageIcons = [BookOpen, Mic, MessageCircle, TimerIcon];
const waveform = [4,13,23,47,70,49,88,117,79,53,37,13,26,71,117,161,131,80,56,31,10,22,48,78,108,83,55,35,19,7];
const learningChat = "https://chatgpt.com/";
type Mutation = Record<string, unknown>;
type Send = (action: Mutation, audio?: Blob | null) => Promise<Snapshot | undefined>;

export default function Studio() {
  const [view, setView] = useState<View>("Today");
  const [snapshot, setSnapshot] = useState<Snapshot>({ revision: 0, state: initialState() });
  const [online, setOnline] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(false);
  const [stage, setStage] = useState(0);
  const [skippedDay, setSkippedDay] = useState<number>();
  const [attendanceDate, setAttendanceDate] = useState("");
  const [today, setToday] = useState("");
  const [signin, setSignin] = useState(false);

  async function reload() {
    try {
      const response = await fetch("/api/studio", { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 401) setSignin(true);
        throw new Error(response.status === 401 ? "Sign in to save and review your practice." : "Couldn’t load your practice history. Try again.");
      }
      setSnapshot(await response.json());
      setSignin(false);
      setOnline(true);
      setStatus("");
    } catch (error) {
      setOnline(false);
      setStatus(error instanceof Error ? error.message : "Couldn’t connect. Try again.");
    }
  }

  useEffect(() => {
    setToday(yerevanDate());
    void reload();
  }, []);

  async function send(action: Mutation, audio?: Blob | null) {
    if (!online || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const data = { ...action, revision: snapshot.revision };
      const form = audio ? new FormData() : null;
      if (form && audio) {
        form.set("action", JSON.stringify(data));
        form.set("audio", audio, audio instanceof File ? audio.name : "recording");
      }
      const response = await fetch("/api/studio", {
        method: "POST", headers: form ? undefined : { "Content-Type": "application/json" },
        body: form ?? JSON.stringify(data),
      });
      const result = await response.json() as Snapshot & { error?: string };
      if (!response.ok) {
        if (response.status === 409) await reload();
        throw new Error(result.error || "Your changes could not be saved. Try again.");
      }
      setSnapshot(result);
      return result as Snapshot;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Your changes could not be saved.");
    } finally { setBusy(false); }
  }

  const { state } = snapshot;
  const current = currentLesson(state);
  const { lesson, answers } = current;
  const completed = state.records.filter(record => record.completed);
  const absences = state.attendance.filter(entry => entry.status === "Absent");
  const due = state.homework.filter(item => item.status !== "Reviewed");
  const mistakes = recurring(state);
  const open = session && skippedDay !== lesson.day;
  const showStage = (index: number) => { setSkippedDay(undefined); setStage(index); setSession(true); };
  const go = (next: View) => { setView(next); window.scrollTo(0,0); };

  return <div className="shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => go("Today")}><span className="brand-icon"><AudioLines size={23}/></span><span>Speaking Studio<small>English practice</small></span></button>
      <nav aria-label="Studio pages">{navigation.map(({page,icon:Icon}) => <button key={page} className={view === page ? "active" : ""} aria-current={view === page ? "page" : undefined} onClick={() => go(page)}><Icon size={19}/><span>{page}</span>{page === "Homework" && due.length > 0 && <em>{due.length}</em>}</button>)}</nav>
      <div className="side-bottom">
        <div className="side-level"><span className="side-level-icon"><ChartNoAxesColumnIncreasing size={19}/></span><div><strong>{lesson.level}</strong><span>Target · Advanced</span></div></div>
        <a href={learningChat} className="chat-link" target="_blank" rel="noreferrer"><MessageCircle size={16}/> Open ChatGPT</a>
      </div>
    </aside>
    <div className="main-shell"><a href="/" className="backhome">Back to journey</a>
      <header className="topbar"><span>{view === "Today" ? "Today’s practice" : view}</span><div><span className="today-date"><CalendarDays size={16}/>{today ? dateLabel(today) : "Yerevan time"}</span><span className="avatar" aria-label="Profile">S</span></div></header>
      <main className="main">
        {status && <div className="notice" role="alert">{status} {!online && (signin ? <a href="/signin-with-chatgpt?return_to=%2Fpractice" target="_top">Sign in</a> : <button className="plain audio-link" onClick={reload}>Retry</button>)}</div>}
        {view === "Today" && !open && <>
          <div className="intro"><h1>Today’s practice</h1><p>Day {lesson.day} of your English speaking practice</p></div>
          <section className="hero" aria-labelledby="lesson-title">
            <div className="wave" aria-hidden="true">{waveform.map((height, index) => <i key={index} style={{height,opacity: .25 + (index % 6) * .11}}/>)}</div>
            <div className="hero-content">
              <div className="hero-kicker"><Mic size={15}/> {lesson.track}</div>
              <h2 id="lesson-title">{lesson.title}</h2>
              <p>{lesson.day === 1 ? "Practice telling a clear, concise story about a problem you solved at work." : lesson.question}</p>
              <div className="hero-actions">
                <button className="button primary" onClick={() => showStage(answers.length ? Math.min(3, (answers.at(-1)?.stage ?? 0) + 1) : 0)}><Play size={17} fill="currentColor"/> {answers.length ? "Resume session" : "Start session"}</button>
                <span><Clock3 size={16}/> 15–20 min</span><span className="level-chip">{lesson.level}</span>
              </div>
            </div>
          </section>
          <div className="dashboard">
            <section className="card outline"><div className="card-heading"><h2>Session plan</h2><span>4 activities</span></div>
              {stages.map((item, index) => {
                const Icon = stageIcons[index];
                const answered = answers.some(answer => answer.stage === index);
                return <button className="plan-row" key={item.name} onClick={() => showStage(index)}>
                  <span className="plan-icon"><Icon size={19}/></span><span className="row-text"><strong>{item.name}</strong><span>{["Read, listen and make an example", "Develop a clear spoken answer", "Think on your feet", lesson.examStyle][index]}</span></span><span className="row-time">{answered ? <CircleCheck size={18} aria-label="Answered"/> : item.time}</span>
                </button>;
              })}
            </section>
            <div className="dashboard-right">
              <section className="card focus"><span className="plan-icon"><BookOpen size={19}/></span><div><h2>Today’s focus</h2><p>{lesson.focus ?? (lesson.day === 1 ? "Past simple for finished actions" : "Clear answers with specific examples")}</p><small>{lesson.day === 1 ? "“I first noticed the problem when…”" : lesson.drill ?? lesson.cue}</small></div></section>
              <section className="card overview"><div className="card-heading"><h2>Your progress</h2><button className="plain text-button" onClick={() => go("Progress")}>View progress</button></div>
                <div className="metrics"><div><strong>{online ? completed.length : "—"}</strong><span>Completed</span></div><div><strong>{online ? absences.length : "—"}</strong><span>Absences</span></div><div><strong>{online ? due.length : "—"}</strong><span>Homework</span></div></div>
              </section>
            </div>
          </div>
        </>}
        {view === "Today" && open && <>
          <div className="intro workspace-intro"><div><h1>{lesson.title}</h1><p>Day {lesson.day} · {lesson.level} · 15–20 min</p></div><button className="button secondary" onClick={() => setSession(false)}>Session overview</button></div>
          <div className="session-layout">
            <section className="card activity-list" aria-label="Session activities">
              {stages.map((item,index) => {
                const Icon = stageIcons[index];
                return <button key={item.name} onClick={() => showStage(index)} aria-current={stage === index ? "step" : undefined} className={stage === index ? "active" : ""}><Icon size={18}/><span>{item.name}</span>{answers.some(answer => answer.stage === index) && <Check size={16}/>}</button>;
              })}
              <div className="finish">
                <button className="button primary" disabled={!online || busy || !answers.some(answer => answer.stage === 1)} onClick={async () => {
                  if (await send({ type:"complete", day:lesson.day })) { setSkippedDay(lesson.day + 1); setSession(false); go("History"); }
                }}><CircleCheck size={17}/> Complete Day {lesson.day}</button>
                <p className="fine">Save your main answer and review its feedback to complete this day.</p>
              </div>
            </section>
            <Activity key={`${lesson.day}-${stage}`} lesson={lesson} stage={stage} answers={answers} busy={busy} online={online} send={send} next={() => stage < 3 && showStage(stage + 1)} />
          </div>
        </>}
        {view === "History" && <>
          <div className="intro"><h1>Practice history</h1><p>Review what you said, the feedback you received and your attendance.</p></div>
          <div className="dashboard">
            <section className="card inner"><div className="card-heading"><h2>Sessions</h2><span>{completed.length} completed</span></div>
              {state.records.slice().reverse().map(item => <details key={item.lesson.day} className="disclosure">
                <summary><span><strong>Day {item.lesson.day} · {item.lesson.title}</strong><small>{item.completed ? `Completed · ${dateLabel(item.completed)}` : "In progress"} · {item.answers.length} {item.answers.length === 1 ? "answer" : "answers"}</small></span><ChevronDown size={19}/></summary>
                {!item.answers.length && <p className="empty">Your saved answers will appear here.</p>}
                {item.answers.slice().reverse().map(answer => <AnswerReview key={answer.id} answer={answer} lesson={item.lesson} onTeacher={send} busy={busy}/>)}
              </details>)}
            </section>
            <section className="card inner"><div className="card-heading"><h2>Attendance</h2><span>Yerevan time</span></div>
              <ul className="attendance">{state.attendance.slice().sort((a,b) => b.date.localeCompare(a.date)).map(entry => <li key={entry.date}><div><strong>{dateLabel(entry.date)}</strong><span>{entry.detail}</span></div><span className={`pill ${entry.status.toLowerCase()}`}>{entry.status}</span>{entry.status === "Absent" && <button className="plain text-button" disabled={busy} onClick={() => send({type:"attendance",date:entry.date,undo:true})}>Undo</button>}</li>)}</ul>
              <form className="attendance-form" onSubmit={async event => { event.preventDefault(); if (await send({ type:"attendance", date:attendanceDate })) setAttendanceDate(""); }}>
                <label htmlFor="absence">Record a confirmed absence</label>
                <div className="toolbar"><input id="absence" type="date"  max={yerevanDate(new Date(Date.now() - 86400000))} value={attendanceDate} onChange={event => setAttendanceDate(event.target.value)} required/><button className="button secondary small" disabled={!online || busy}>Record absence</button></div>
                <p className="fine">An absence leaves the current day open.</p>
              </form>
            </section>
          </div>
        </>}
        {view === "Progress" && <>
          <div className="intro"><h1>Your progress</h1><p>Compare your practice and see which corrections to revisit.</p></div>
          <div className="stat-grid">
            <Stat label="Completed sessions" value={completed.length} icon={CircleCheck}/>
            <Stat label="Saved answers" value={state.records.reduce((n, record) => n + record.answers.length, 0)} icon={Mic}/>
            <Stat label="Current practice level" value={lesson.level} icon={ChartNoAxesColumnIncreasing}/>
          </div>
          <div className="dashboard progress-grid">
            <section className="card inner"><div className="card-heading"><h2>Recurring errors</h2><span>Transcript checks</span></div>
              {mistakes.length === 0 ? <p className="empty">After you save answers, patterns flagged by the review will appear here.</p> : <div className="patterns">{mistakes.map(item => <div key={item.tag}><div><strong>{item.tag}</strong><span>{item.count} {item.count === 1 ? "answer" : "answers"}</span></div><progress value={item.count} max={Math.max(...mistakes.map(mistake => mistake.count))} />{state.records.flatMap(r => r.answers).length >= 10 && <small>{item.before} in the previous 5 answers · {item.recent} in the latest 5</small>}</div>)}</div>}
            </section>
            <section className="card inner"><div className="card-heading"><h2>Practice milestones</h2></div>
              {completed.length ? <ul className="attendance">{completed.slice().reverse().map(item => <li key={item.lesson.day}><div><strong>Day {item.lesson.day} · {item.lesson.title}</strong><span>{dateLabel(item.completed!)} · {item.lesson.level}</span></div><CircleCheck size={20}/></li>)}</ul> : <p className="empty">Complete Day 1 to set your baseline.</p>}
              <p className="fine level-note">Practice difficulty rises with completed sessions. This is a study level.</p>
            </section>
          </div>
        </>}
        {view === "Homework" && <>
          <div className="intro"><h1>Homework</h1><p>Short exercises based on your speaking answers.</p></div>
          <section className="card inner homework-list">
            <div className="card-heading"><h2>Assignments</h2><span>{due.length} open</span></div>
            {state.homework.length === 0 ? <p className="empty">Your first assignment appears when you complete Day 1.</p> : state.homework.slice().reverse().map(item =>
              <details className="disclosure" key={item.day}><summary><span><strong>Day {item.day} practice</strong><small>{item.status} · 3–5 min</small></span><ChevronDown size={19}/></summary>
                <div className="assignment"><p>{item.task}</p>
                  {item.answer && <blockquote>{item.answer}</blockquote>}
                  {item.notes && <Notes notes={item.notes}/>}
                  {item.status !== "Reviewed" && <form onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; const text = new FormData(form).get("text"); if (await send({type:"homework",day:item.day,text})) form.reset(); }}>
                    <label htmlFor={`homework-${item.day}`}>{item.answer ? "Submit a retry" : "What did you say?"}</label><textarea id={`homework-${item.day}`} name="text" minLength={8} maxLength={5000} required placeholder="Type what you said out loud."/>
                    <div className="toolbar"><button className="button primary small" disabled={!online || busy}>Submit homework</button>{item.status === "Submitted" && <button className="button secondary small" type="button" disabled={!online || busy} onClick={() => send({type:"homework", day:item.day, review:true})}>Mark reviewed</button>}</div>
                  </form>}
                </div>
              </details>)}
          </section>
        </>}
      </main>
    </div>
  </div>;
}

function Stat({ value, label, icon: Icon }: { value: string | number; label: string; icon: typeof Mic }) {
  return <div className="card stat"><span className="plan-icon"><Icon size={21}/></span><div><strong>{value}</strong><span>{label}</span></div></div>;
}

function Notes({ notes }: { notes: Note[] }) {
  return <div className="notes">{notes.map((note, index) => <div key={index} className="note">
    <strong>{note.skill}</strong>
    {note.original && note.corrected && <div className="correction"><span><small>You said</small><q>{note.original}</q></span><span><small>Try</small><q>{note.corrected}</q></span></div>}
    <p>{note.advice}</p>
  </div>)}</div>;
}

function AnswerReview({ answer, lesson, onTeacher, busy }: { answer: Answer; lesson: Lesson; onTeacher: Send; busy: boolean }) {
  const [copy, setCopy] = useState("");
  const [teacher, setTeacher] = useState(answer.teacher ?? "");
  const model = (lesson.words.find(([phrase]) => answer.text.toLowerCase().includes(phrase)) ?? lesson.words[answer.stage % lesson.words.length])[2];
  const source = answer.audio ? `/api/audio?id=${answer.id}` : undefined;
  const prompt = stagePrompt(lesson, answer.stage, answer.follow);
  return <article className="answer-review">
    <div className="card-heading"><h3>{stages[answer.stage].name}</h3><span>{dateLabel(answer.date)}</span></div>
    <p className="review-question">{prompt}</p><blockquote>{answer.text}</blockquote>
    {source && <div className="audio-row"><audio controls preload="none" src={source} aria-label="Saved recording"/><a className="plain text-button" href={source} download={`day-${lesson.day}-recording`}>Download audio</a>{answer.seconds ? <span className="fine">{answer.seconds}s</span> : null}</div>}
    <div className="feedback-head"><h4>Practice feedback</h4><Speak text={model} label="Play model example"/></div>
    <Notes notes={answer.notes}/>
    <ReadBack example={model} transcript={answer.readback} busy={busy} onCheck={text => { void onTeacher({type:"readback",id:answer.id,text}); }}/>
    {answer.teacher && <div className="note teacher"><strong>Tutor feedback</strong><p>{answer.teacher}</p></div>}
    <details className="tutor"><summary>Review with ChatGPT <ChevronDown size={16}/></summary>
      <p className="fine">Copy the prompt into your daily check-in. Speak your answer in Voice mode if you want spoken feedback. You can save the corrections here.</p>
      <div className="toolbar">
        <button className="button secondary small" type="button" onClick={async () => {
          const request = `Review my Day ${lesson.day} English speaking answer at ${lesson.level}. Prompt: ${prompt}\nAnswer transcript: ${answer.text}\nGive high-impact grammar, sentence structure and vocabulary feedback. Give pronunciation feedback only when you can hear my voice. Show original and corrected examples and suggest a retry. Keep the answer in English, with concise Armenian only if needed.`;
          try { await navigator.clipboard.writeText(request); setCopy("Prompt copied"); }
          catch { setCopy("Use the prompt and transcript shown above."); }
        }}>Copy review prompt</button>
        <a className="text-button" href={learningChat} target="_blank" rel="noreferrer">Open daily check-in</a>
        <span className="fine" role="status">{copy}</span>
      </div>
      <form onSubmit={async event => { event.preventDefault(); await onTeacher({type:"teacher", id:answer.id,text:teacher}); }}>
        <label htmlFor={`teacher-${answer.id}`}>Tutor feedback</label>
        <textarea id={`teacher-${answer.id}`} value={teacher} maxLength={5000} onChange={event => setTeacher(event.target.value)} required rows={3} />
        <button className="button secondary small" disabled={busy || !teacher.trim()}>Save tutor feedback</button>
      </form>
    </details>
  </article>;
}

function Activity({ lesson, stage, answers, busy, online, send, next }: { lesson:Lesson; stage:number; answers:Answer[]; busy:boolean; online:boolean; send:Send; next:()=>void }) {
  const [follow, setFollow] = useState(0);
  const [showHy, setShowHy] = useState(false);
  const [draft, setDraft] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [seconds, setSeconds] = useState<number>();
  const [latestId, setLatestId] = useState("");
  const attempt = useRef<{ text: string; audio: Blob | null; follow: number; id: string } | null>(null);
  const current = answers.filter(answer => answer.stage === stage && (stage !== 2 || answer.follow === follow)).at(-1);
  const selected = latestId ? answers.find(answer => answer.id === latestId) ?? current : current;
  const submit = async () => {
    if (attempt.current?.text !== draft || attempt.current.audio !== audio || attempt.current.follow !== follow) {
      attempt.current = { text:draft, audio, follow, id:crypto.randomUUID() };
    }
    const id = attempt.current.id;
    if (await send({ type:"answer", day:lesson.day, stage, follow, text:draft, id, seconds },audio)) {
      attempt.current = null;
      setLatestId(id); setDraft(""); setAudio(null); setSeconds(undefined);
    }
  };
  return <section className="card inner activity">
    <div className="card-heading"><h2>{stages[stage].name}</h2><span className="with-icon"><Clock3 size={16}/> {stages[stage].time}</span></div>
    <p className="activity-detail">{stages[stage].detail}{stage === 1 && lesson.day === 1 ? " Aim for 45–60 seconds." : ""}</p>
    {stage === 0 && <div className="vocab">{lesson.words.map(([word, meaning, example]) => <div key={word}><div><strong>{word}</strong><span>{meaning}</span><em>{example}</em></div><Speak text={example}/></div>)}</div>}
    {stage === 2 && <div className="toolbar follow-choices">{lesson.follow.map((_,index) => <button key={index} className={`button secondary small ${follow === index ? "chosen" : ""}`} aria-pressed={follow === index} onClick={() => { setFollow(index); setLatestId(""); }}>{`Question ${index + 1}`}</button>)}</div>}
    {stage === 3 && <Timer prep={lesson.prepTime} duration={lesson.examTime}/>}
    <div className="prompt">
      <strong>{stagePrompt(lesson,stage,follow)}</strong>
      {stage === 1 && <p>{lesson.cue}</p>}
      {stage === 3 && <p>{lesson.examStyle}</p>}
      {lesson.drill && <p>{lesson.drill}</p>}
      <button type="button" className="plain text-button" onClick={() => setShowHy(!showHy)} aria-expanded={showHy}>{showHy ? "Hide Armenian clarification" : "Armenian clarification"}</button>
      {showHy && <p lang="hy">{armenian[stage]}</p>}
    </div>
    <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label htmlFor="transcript">Your spoken answer</label>
      <Voice audio={audio} onAudio={(blob,duration) => { setAudio(blob); setSeconds(duration); }} onDictate={text => setDraft(previous => [previous,text].filter(Boolean).join(" ").slice(0,5000))} />
      <textarea id="transcript" placeholder="Dictate or type what you said out loud." rows={4} value={draft} onChange={event => setDraft(event.target.value)} maxLength={5000} required />
      <div className="toolbar submit-row">
        <button className="button primary" disabled={!online || busy || draft.trim().split(/\s+/).length < 3}>{busy ? "Saving…" : "Save & review"}</button>
        {stage < 3 && <button className="button secondary" type="button" onClick={next}>Next activity</button>}
      </div>
    </form>
    {selected && <div className="latest-feedback" aria-live="polite"><AnswerReview key={selected.id} answer={selected} lesson={lesson} onTeacher={send} busy={busy}/></div>}
  </section>;
}
