export const stages = [
  { name: "Warm-up & vocabulary", time: "3 min", icon: "book", detail: "Read the examples out loud, then use a word in your own sentence." },
  { name: "Main speaking prompt", time: "5 min", icon: "mic", detail: "Speak, review your transcript and say the answer again with one correction." },
  { name: "Follow-up questions", time: "4 min", icon: "chat", detail: "Answer one question aloud, then try the other with less planning time." },
  { name: "Exam-style speaking", time: "5 min", icon: "timer", detail: "Use the timer, review the feedback and try a second take." },
] as const;

type Topic = {
  title: string; track: string; question: string; cue: string; warm: string;
  words: [string, string, string][]; follow: [string, string]; exam: string;
};

const topics: Topic[] = [
  { title: "Explaining a bug you fixed", track: "Professional English",
    question: "Can you walk me through a bug you fixed at work?",
    cue: "Describe the problem, how you found the cause, what you changed and what happened after the fix. Use the past simple for finished actions.",
    warm: "What is one software issue you remember investigating? Use one phrase below in your own sentence.",
    words: [
      ["walk someone through", "explain something step by step", "I walked my teammate through the fix."],
      ["reproduce", "make a problem happen again", "I reproduced the issue on staging."],
      ["narrow down", "reduce the number of possible causes", "The logs helped me narrow down the cause."],
      ["root cause", "the underlying reason something failed", "The root cause was a missing validation check."],
      ["verify", "check that something works as expected", "I verified the fix with a test."],
    ],
    follow: ["How did you rule out another possible cause?", "How would you explain the same bug to a non-technical colleague?"],
    exam: "Some teams fix symptoms quickly. Others wait until they find the root cause. Which approach would you choose for a customer-facing problem, and why?" },
  { title: "Rescheduling an appointment", track: "Everyday conversation",
    question: "Call a clinic to move an appointment. Explain the situation, ask about alternatives and confirm the new time.",
    cue: "Stay polite and give enough detail for the other person to help you.",
    warm: "Politely ask to move a meeting using one of the expressions below.",
    words: [["reschedule","arrange for a different time","Could I reschedule my appointment?"],["available","free at a certain time","Are you available on Friday?"],["work for me","suit my schedule","Friday morning would work for me."],["confirm","check that an arrangement is final","Could you confirm the time?"],["at short notice","with little warning","Thanks for helping at short notice."]],
    follow: ["What would you say if the only opening overlaps with work?", "How would your tone change if you were talking to a friend?"],
    exam: "Describe a time you changed a plan unexpectedly. Explain what changed, how you handled it and what you learned." },
  { title: "Making a decision on the spot", track: "Spontaneous fluency",
    question: "You have 30 minutes free before an important meeting. Decide how to use them and explain your reasoning.",
    cue: "Take ten seconds to think. Give your decision, one reason and a concrete example.",
    warm: "Give a quick preference using one phrase below. What would you do with a free evening?",
    words: [["weigh up","compare advantages and disadvantages","I weighed up the options before deciding."],["make the most of","use something as well as possible","I tried to make the most of the extra time."],["prioritize","decide what matters most","I would prioritize preparation."],["trade-off","a benefit gained at a cost","There is a trade-off between speed and accuracy."],["in hindsight","looking back after an event","In hindsight, I should have prepared earlier."]],
    follow: ["What would change if you had only five minutes?", "Give the strongest reason for choosing the opposite approach."],
    exam: "Do you agree that making a quick decision is usually better than waiting for more information? Support your position with an example." },
  { title: "Learning a useful skill", track: "Exam preparation",
    question: "Describe a skill you learned outside school. What made it difficult, and how did you improve?",
    cue: "Organize your answer around a starting point, a challenge and a result.",
    warm: "Name a skill you are learning and use one phrase below to explain how you practice.",
    words: [["pick up","learn informally","I picked up a few useful habits from a coworker."],["get the hang of","learn how to do something","It took a week to get the hang of it."],["setback","a problem that delays progress","The mistake was a temporary setback."],["gradually","little by little","I gradually became more confident."],["persistence","continuing despite difficulty","Persistence helped me finish the course."]],
    follow: ["What would you do differently if you started again?", "Do adults and children learn practical skills in the same way?"],
    exam: "Describe a person who taught you something valuable. Say who they were, what they taught you, and why the experience mattered." },
  { title: "Explaining a technical trade-off", track: "Technical English",
    question: "Explain a choice between two technologies or designs. Which would you choose for a small team and why?",
    cue: "Describe one trade-off and when your recommendation would change.",
    warm: "Name one technical choice your team faced and use one phrase below to introduce it.",
    words: [["maintainability","how easy something is to maintain","We chose the simpler design for maintainability."],["scale up","handle more work or users","The service can scale up if demand increases."],["constraint","a limit on the options","The main constraint was time."],["drawback","a disadvantage","The main drawback is the additional setup."],["justify","give a good reason for something","The team could justify the extra cost."]],
    follow: ["What data would change your mind?", "Explain your recommendation to a manager who does not write code."],
    exam: "A team can ship a simple version this week or spend a month designing for growth. Recommend an option and address one objection." },
  { title: "Resolving a misunderstanding", track: "Everyday conversation",
    question: "Imagine someone misunderstood your message. Explain what happened and how you would clarify it without blaming them.",
    cue: "Acknowledge the misunderstanding, explain your intention and propose a next step.",
    warm: "Use one phrase below to clear up a small misunderstanding.",
    words: [["clear up","remove confusion","Can we clear up a misunderstanding?"],["assume","believe something without checking","I assumed the meeting was online."],["come across","sound or seem a certain way","My message came across as abrupt."],["rephrase","say something in a different way","Let me rephrase that."],["find common ground","agree on part of an issue","We found common ground quickly."]],
    follow: ["How would you respond if the person was still upset?", "When is a call better than a written reply?"],
    exam: "Describe a situation where a misunderstanding led to a positive change. Explain what people learned from it." },
];

const variations = [
  "Use a specific example from a different situation.",
  "Give two possible explanations and defend the stronger one.",
  "Speak to a skeptical listener and respond to a reasonable objection.",
  "Explain what evidence could change your conclusion.",
  "Explain an exception and why it matters.",
];

const focusDrills: Record<string, string> = {
  "Past simple and participles": "Use two past-simple verbs for finished actions. Try “I called” and “I explained.”",
  "Subject–verb agreement": "Give one example about yourself and retell it about another person. Check how the verb changes.",
  "Articles": "Introduce one object or person with “a” or “an,” then refer to the same one with “the.”",
  "Linking ideas": "Give one reason using “because” and a full clause. Say the same reason using “because of” and a noun phrase.",
  "Verb and preposition combinations": "Use “depend on” or “explain it to someone” in a new example.",
  "Natural word combinations": "Use “do research” or “do homework” in a complete sentence about a real example.",
};

export function lessonFor(day: number, focus?: string) {
  const topic = topics[(day - 1) % topics.length];
  const cycle = Math.floor((day - 1) / topics.length);
  const level = day <= 5 ? "B1–B2" : day <= 12 ? "B2" : day <= 20 ? "B2–C1" : "C1 practice";
  const examStyle = day % 2 ? "TOEFL-style opinion" : "IELTS-style long turn";
  return {
    ...topic, day, level, examStyle,
    title: cycle ? `${topic.title} · extension` : topic.title,
    cue: [topic.cue, cycle ? variations[(cycle - 1) % variations.length] : "", day > 12 ? "Qualify your position and address a counterargument." : ""].filter(Boolean).join(" "),
    examTime: day % 2 ? 45 : day > 12 ? 120 : 90,
    prepTime: day % 2 ? 15 : 60,
    focus, drill: focus ? focusDrills[focus] : undefined,
  };
}
export type Lesson = ReturnType<typeof lessonFor>;

export function yerevanDate(date = new Date()) {
  const pieces = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yerevan", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  return ["year", "month", "day"].map(field => pieces.find(piece => piece.type === field)?.value).join("-");
}

export function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
}

export const skills = ["Grammar", "Sentence structure", "Vocabulary", "Pronunciation"] as const;
export type Skill = (typeof skills)[number];
export type Note = { skill: Skill; advice: string; original?: string; corrected?: string; tag?: string };
export type Answer = { id: string; stage: number; follow: number; text: string; notes: Note[]; date: string; audio?: boolean; seconds?: number; teacher?: string; readback?: string };
export type LessonRecord = { lesson: Lesson; answers: Answer[]; completed?: string };
export type Homework = { day: number; task: string; status: "Due" | "Submitted" | "Reviewed"; answer?: string; notes?: Note[] };
export type Attendance = { date: string; status: "Open" | "Present" | "Absent"; detail: string };
export type StudioState = { game?: import("./game").Game; records: LessonRecord[]; attendance: Attendance[]; homework: Homework[] };
export type Snapshot = { revision: number; state: StudioState };

export function initialState(): StudioState {
  return { records: [{ lesson: lessonFor(1), answers: [] }],
    attendance: [], homework: [] };
}

export function currentLesson(state: StudioState) {
  const last = state.records.at(-1)!;
  return last.completed ? { lesson: lessonFor(last.lesson.day + 1, recurring(state)[0]?.tag), answers: [] } : last;
}

export function recurring(state: StudioState) {
  const counts = new Map<string, { tag: string; count: number; before: number; recent: number }>();
  const answers = state.records.flatMap(record => record.answers);
  for (const [index, answer] of answers.entries()) {
    for (const tag of new Set(answer.notes.flatMap(note => note.tag ? [note.tag] : []))) {
      const item = counts.get(tag) ?? { tag, count: 0, before: 0, recent: 0 };
      item.count++;
      if (index >= answers.length - 5) item.recent++;
      if (index >= answers.length - 10 && index < answers.length - 5) item.before++;
      counts.set(tag, item);
    }
  }
  return [...counts.values()].sort((a,b) => (b.recent * 2 + b.count) - (a.recent * 2 + a.count));
}

export function stagePrompt(lesson: Lesson, stage: number, follow = 0) {
  return [lesson.warm, lesson.question, lesson.follow[follow], lesson.exam][stage] ?? lesson.question;
}

export const armenian: Record<number, string> = {
  0: "Ընտրիր մի արտահայտություն ու բարձրաձայն կազմիր քո օրինակը։",
  1: "Պատմիր դեպքը հերթականությամբ՝ խնդիր, պատճառ, լուծում և արդյունք։",
  2: "Սկզբում ուղիղ պատասխանիր, հետո բեր մեկ օրինակ։",
  3: "Կարճ պատրաստվիր, հետո խոսիր մինչև ժամանակի ավարտը։",
};
