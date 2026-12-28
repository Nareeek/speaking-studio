import type { Lesson, Note } from "./practice";

type Rule = { skill: Note["skill"]; pattern: RegExp; substitute: string; advice: string; tag: string };
const rules: Rule[] = [
  { skill: "Grammar", pattern: /\b(?:I|we|they) (?:have|has) went\b/i, substitute: "went", advice: "For a finished event, use the past simple. After “have,” the participle is “gone.”", tag: "Past simple and participles" },
  { skill: "Grammar", pattern: /\b(?:I|we|they) (?:have|has) (?:stucked\b|stuck(?=\s+(?:in|at)\b|\s*(?:[.,!?;]|$)))/i, substitute: "got stuck", advice: "Use “got stuck” for the event or “was stuck” for the state.", tag: "Past simple and participles" },
  { skill: "Grammar", pattern: /\bdid(?:n't| not) (went|saw|found|fixed|knew|wanted|thought|checked|made)\b/i, substitute: "", advice: "After “didn’t,” use the base form of the main verb.", tag: "Past simple and participles" },
  { skill: "Grammar", pattern: /\b(?:yesterday|last week|last month|last year)\s*,?\s+I have (?:worked|fixed|found|checked|tested|noticed)\b/i, substitute: "", advice: "A finished time such as “yesterday” calls for the past simple.", tag: "Past simple and participles" },
  { skill: "Grammar", pattern: /\b(he|she|it) don't\b/i, substitute: "", advice: "Use “doesn’t” with he, she or it.", tag: "Subject–verb agreement" },
  { skill: "Grammar", pattern: /\b(I|you|we|they) doesn't\b/i, substitute: "", advice: "Use “don’t” with I, you, we or they.", tag: "Subject–verb agreement" },
  { skill: "Grammar", pattern: /\bas (?:a )?software engineer\b/i, substitute: "as a software engineer", advice: "Use “a” before a singular job title.", tag: "Articles" },
  { skill: "Grammar", pattern: /\b(an) (bug|test|fix|user|team|meeting)\b/i, substitute: "", advice: "Use “a” before a consonant sound, including the first sound in “user.”", tag: "Articles" },
  { skill: "Sentence structure", pattern: /\bbecause of (the|my|our) (\w+) (?:was|were|had)\b/i, substitute: "", advice: "Introduce a full clause with “because.” Use “because of” before a noun phrase.", tag: "Linking ideas" },
  { skill: "Sentence structure", pattern: /\bthe reason (?:is|was) because\b/i, substitute: "the reason was that", advice: "After “the reason was,” use “that” to introduce your explanation.", tag: "Linking ideas" },
  { skill: "Vocabulary", pattern: /\bexplain me (the|this|that|these|those|your|my|our|his|her|its|their|a|an|how|why|what|where|who|which)\b/i, substitute: "", advice: "Explain something to someone. The thing you explain comes first.", tag: "Verb and preposition combinations" },
  { skill: "Vocabulary", pattern: /\bdiscuss about\b/i, substitute: "discuss", advice: "“Discuss” takes a direct object, as in “discuss the issue.”", tag: "Verb and preposition combinations" },
  { skill: "Vocabulary", pattern: /\bdepend(s|ed)? of\b(?! course\b)/i, substitute: "", advice: "The usual combination is “depend on.”", tag: "Verb and preposition combinations" },
  { skill: "Vocabulary", pattern: /\b(make|made) a (research|homework)\b(?=\s*(?:[.,!?;]|$)|\s+(?:on|about|for|with|and|in|at|before|after|yesterday|today|last|this)\b)/i, substitute: "", advice: "Use “do research” or “do homework.” Both nouns are uncountable here.", tag: "Natural word combinations" },
];

const baseForm: Record<string,string> = { went:"go", saw:"see", found:"find", fixed:"fix", knew:"know", wanted:"want", thought:"think", checked:"check", made:"make" };

export function review(text: string, lesson: Lesson, stage: number, withAudio: boolean): Note[] {
  const notes: Note[] = [];
  // Phones and dictation insert curly apostrophes, and the rules use straight ones.
  text = text.replace(/’/g, "'");
  for (const rule of rules) {
    const match = text.match(rule.pattern);
    if (!match) continue;
    const original = match[0];
    let corrected = rule.substitute;
    if (original.toLowerCase() === corrected.toLowerCase()) continue;
    if (rule.tag === "Past simple and participles" && /have|has/i.test(original)) {
      corrected = /stuck|went/i.test(original)
        ? original.replace(/(?:have|has) (?:went|stuck(?:ed)?)/i, corrected)
        : original.replace(/\bhave /i, "");
    }
    if (baseForm[match[1]?.toLowerCase()]) corrected = "didn’t " + baseForm[match[1].toLowerCase()];
    if (/ don't/i.test(original)) corrected = original.replace(/don't/i, "doesn’t");
    if (/ doesn't/i.test(original)) corrected = original.replace(/doesn't/i, "don’t");
    if (/^explain me /i.test(original)) corrected = /^(?:how|why|what|where|who|which)$/i.test(match[1])
      ? `explain to me ${match[1]} …`
      : `explain ${match[1]} … to me`;
    if (/^depend/i.test(original)) corrected = original.replace(/of$/i, "on");
    if (match[2] && rule.tag === "Articles") corrected = "a " + match[2];
    if (/^because of /i.test(original)) corrected = original.replace(/because of /i, "because ");
    if (/^the reason is /i.test(original)) corrected = "the reason is that";
    if (/^(?:make|made) a /i.test(original)) corrected = (match[1].toLowerCase() === "made" ? "did " : "do ") + match[2];
    if (corrected && /^[A-Z]/.test(original)) corrected = corrected[0].toUpperCase() + corrected.slice(1);
    if (notes.filter(note => note.skill === rule.skill).length < 2) notes.push({ skill: rule.skill, original, corrected, advice: rule.advice, tag: rule.tag });
  }

  const phrase = lesson.words.find(([word]) => text.toLowerCase().includes(word))
    ?? lesson.words[stage % lesson.words.length];
  if (!notes.some(note => note.skill === "Grammar")) notes.push({
    skill: "Grammar",
    advice: stage === 1 && lesson.day === 1 ? "In your retry, check that finished actions use the past simple, such as “I noticed,” “I checked,” and “I verified.”" : "Read one sentence aloud and check that its subject and verb agree and that the tense matches the time you mean.",
  });
  if (!notes.some(note => note.skill === "Sentence structure")) {
    const wordCount = text.trim().split(/\s+/).length;
    notes.push({ skill: "Sentence structure",
      advice: stage === 0 ? "Read your example aloud and check that it forms one complete thought."
        : wordCount < 20 ? "Develop your answer with one reason or concrete example."
        : stage === 1 && lesson.day === 1 ? "Check that a listener can follow the problem, investigation, fix and result, in that order."
        : "Listen for a clear opening claim, one concrete example, and a short conclusion." });
  }
  if (!notes.some(note => note.skill === "Vocabulary")) notes.push({
    skill: "Vocabulary", advice: `Try “${phrase[0]}” in your retry. ${phrase[2]}`,
  });
  notes.push({ skill: "Pronunciation",
    advice: withAudio
      ? `Play your recording and the model example. Compare word stress and pauses around “${phrase[0]}.” This is a self-check.`
      : `Listen to the model example and repeat it aloud. Focus on the stress in “${phrase[0]}.” Your transcript supplies no pronunciation evidence.` });
  return notes;
}
