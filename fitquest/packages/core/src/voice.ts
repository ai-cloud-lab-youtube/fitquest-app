/**
 * Voice command grammar + intent parser.
 * Shared by the app (live recognition) and the API (so a future wearable / assistant
 * integration can reuse exactly the same grammar).
 *
 * Deliberately keyword-based, not ML: it is instant, works offline, and is easy to
 * extend. English + Hinglish synonyms are included.
 */

export type VoiceIntent =
  | 'start_workout'
  | 'pause'
  | 'resume'
  | 'next'
  | 'previous'
  | 'skip_exercise'
  | 'done_set'
  | 'add_time'
  | 'reduce_time'
  | 'repeat_instructions'
  | 'how_to'
  | 'time_left'
  | 'motivate'
  | 'stop_workout'
  | 'start_walk'
  | 'start_run'
  | 'stop_tracking'
  | 'stats'
  | 'log_water'
  | 'log_weight'
  | 'my_bmi'
  | 'calories_today'
  | 'whats_next'
  | 'open'
  | 'coach_on'
  | 'coach_off'
  | 'help'
  | 'unknown';

export interface VoiceParse {
  intent: VoiceIntent;
  confidence: number;
  args: Record<string, string | number>;
  raw: string;
  matched?: string;
}

interface Rule {
  intent: VoiceIntent;
  patterns: RegExp[];
  weight?: number;
}

const RULES: Rule[] = [
  { intent: 'start_workout', patterns: [/\b(start|begin|let'?s? (go|start)|launch)\b.*\b(workout|training|session|exercise)\b/, /^(start|begin) (workout|training)$/, /\bshuru (karo|kar)\b/, /\bworkout (shuru|start)\b/] },
  { intent: 'pause', patterns: [/\b(pause|hold|wait|stop the timer)\b/, /\bruk(o|ja|jao)?\b/, /\bthoda ruk\b/] },
  { intent: 'resume', patterns: [/\b(resume|continue|unpause|keep going|carry on)\b/, /\bchalu (karo|kar)\b/] },
  { intent: 'next', patterns: [/\bnext\b/, /\b(aage|agla)\b/, /\bmove on\b/] },
  { intent: 'previous', patterns: [/\b(previous|back|last one|go back)\b/, /\bpichla\b/] },
  { intent: 'skip_exercise', patterns: [/\bskip\b/, /\bswap (this|exercise)\b/, /\bchhod\b/] },
  { intent: 'done_set', patterns: [/\b(done|finished|complete[d]?|got it|i'?m done|set done|did it)\b/, /\bho gaya\b/, /\bkar liya\b/] },
  { intent: 'add_time', patterns: [/\b(add|give me|extend|more)\b.*\b(\d+|some|extra)?\s*(second|sec|minute|min)s?\b/, /\b(\d+)\s*(seconds?|secs?|minutes?|mins?)\s*more\b/] },
  { intent: 'reduce_time', patterns: [/\b(reduce|cut|less|shorten)\b.*\b(\d+)?\s*(second|sec|minute|min)s?\b/] },
  { intent: 'repeat_instructions', patterns: [/\b(repeat|say (that )?again|come again|one more time)\b/, /\bdobara\b/, /\bphir se\b/] },
  { intent: 'how_to', patterns: [/\b(how (do|to)|show me|explain|form|technique|steps)\b/, /\bkaise (karu|kare|karna)\b/] },
  { intent: 'time_left', patterns: [/\b(how (much|long)|time)\b.*\b(left|remaining|remain)\b/, /\bkitna (time|samay) (bacha|baki)\b/] },
  { intent: 'motivate', patterns: [/\b(motivate|motivation|encourage|hype|push me|inspire|quote)\b/, /\bhousla\b/] },
  { intent: 'stop_workout', patterns: [/\b(stop|end|finish|quit)\b.*\b(workout|session|training)\b/, /\bworkout (band|khatam)\b/] },
  { intent: 'start_walk', patterns: [/\b(start|begin|track|go for)\b.*\b(walk|walking)\b/, /\bwalk (start|shuru)\b/] },
  { intent: 'start_run', patterns: [/\b(start|begin|track|go for)\b.*\b(run|running|jog|jogging)\b/, /\brun (start|shuru)\b/] },
  { intent: 'stop_tracking', patterns: [/\b(stop|end|finish)\b.*\b(walk|run|tracking|activity)\b/] },
  { intent: 'stats', patterns: [/\b(my )?(stats|progress|summary|steps today|how am i doing|dashboard)\b/] },
  { intent: 'log_water', patterns: [/\b(log|add|drink|drank)\b.*\bwater\b/, /\bpani\b/] },
  { intent: 'log_weight', patterns: [/\b(log|record|update|my)\b.*\bweight\b.*\b(\d+(\.\d+)?)\b/] },
  { intent: 'my_bmi', patterns: [/\b(bmi|body mass|am i (fat|overweight|healthy))\b/] },
  { intent: 'calories_today', patterns: [/\b(calories|kcal|macros|protein)\b.*\b(today|left|remaining|eaten)?\b/] },
  { intent: 'whats_next', patterns: [/\b(what'?s?|what is)\b.*\b(next|coming|after)\b/, /\baage kya\b/] },
  { intent: 'open', patterns: [/\b(open|go to|show|take me to)\b\s+(the\s+)?(home|dashboard|plan|workout|diet|food|nutrition|progress|profile|settings|achievements|badges|cardio|walk|run|coach)\b/] },
  { intent: 'coach_on', patterns: [/\b(coach|voice|talk to me)\b.*\b(on|start|enable)\b/, /\bstart coaching\b/] },
  { intent: 'coach_off', patterns: [/\b(coach|voice)\b.*\b(off|stop|mute|disable)\b/, /\b(be )?quiet\b/, /\bshut up\b/, /\bchup\b/] },
  { intent: 'help', patterns: [/\b(help|what can (i|you) (say|do)|commands|list commands)\b/] },
];

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, forty5: 45, sixty: 60, ninety: 90,
  half: 30, ek: 1, do: 2, teen: 3, char: 4, paanch: 5, das: 10, bees: 20, tees: 30,
};

export function normalizeSpeech(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\w\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractNumber(text: string): number | undefined {
  const digits = text.match(/\b(\d+(\.\d+)?)\b/);
  if (digits) return parseFloat(digits[1]);
  for (const [w, v] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b${w}\\b`).test(text)) return v;
  }
  return undefined;
}

export function parseVoiceCommand(input: string): VoiceParse {
  const raw = input;
  const text = normalizeSpeech(input);
  if (!text) return { intent: 'unknown', confidence: 0, args: {}, raw };

  let best: { rule: Rule; score: number; matched: string } | null = null;
  for (const rule of RULES) {
    for (const p of rule.patterns) {
      const m = text.match(p);
      if (m) {
        // longer matches = more specific = more confident
        const score = (rule.weight ?? 1) * (0.55 + Math.min(m[0].length / Math.max(text.length, 1), 1) * 0.45);
        if (!best || score > best.score) best = { rule, score, matched: m[0] };
      }
    }
  }

  if (!best) return { intent: 'unknown', confidence: 0.15, args: {}, raw };

  const args: Record<string, string | number> = {};
  const n = extractNumber(text);
  if (best.rule.intent === 'add_time' || best.rule.intent === 'reduce_time') {
    const isMin = /\b(minute|min)s?\b/.test(text);
    args.seconds = (n ?? 30) * (isMin ? 60 : 1);
  }
  if (best.rule.intent === 'log_water') {
    const isL = /\b(litre|liter|l)\b/.test(text);
    args.ml = (n ?? 250) * (isL ? 1000 : 1);
  }
  if (best.rule.intent === 'log_weight' && n != null) args.kg = n;
  if (best.rule.intent === 'open') {
    const screen = text.match(/\b(home|dashboard|plan|workout|diet|food|nutrition|progress|profile|settings|achievements|badges|cardio|walk|run|coach)\b/);
    if (screen) args.screen = screen[1];
  }

  return { intent: best.rule.intent, confidence: Math.min(0.99, best.score), args, raw, matched: best.matched };
}

export interface CommandHelp {
  say: string;
  does: string;
  group: 'workout' | 'tracking' | 'info' | 'coach';
}

export const COMMAND_HELP: CommandHelp[] = [
  { say: '“Start workout”', does: 'Begins today’s session with the voice coach', group: 'workout' },
  { say: '“Done” / “Set done”', does: 'Logs the set and starts your rest timer', group: 'workout' },
  { say: '“Next” / “Previous”', does: 'Moves between exercises', group: 'workout' },
  { say: '“Skip this exercise”', does: 'Swaps in an easier alternative', group: 'workout' },
  { say: '“Pause” / “Resume”', does: 'Freezes or continues the timer', group: 'workout' },
  { say: '“Add 30 seconds”', does: 'Extends the rest or hold timer', group: 'workout' },
  { say: '“How do I do this?”', does: 'Reads the step-by-step technique aloud', group: 'workout' },
  { say: '“How much time left?”', does: 'Announces the remaining time', group: 'workout' },
  { say: '“Motivate me”', does: 'Drops a fresh line of motivation', group: 'coach' },
  { say: '“Quiet” / “Coach on”', does: 'Mutes or unmutes the voice coach', group: 'coach' },
  { say: '“Start walk” / “Start run”', does: 'Begins GPS tracking with live pace', group: 'tracking' },
  { say: '“Stop tracking”', does: 'Ends and saves the activity', group: 'tracking' },
  { say: '“Log water 500 ml”', does: 'Adds to today’s hydration', group: 'tracking' },
  { say: '“Log weight 74.5”', does: 'Records a weigh-in and re-tunes your plan', group: 'tracking' },
  { say: '“What’s my BMI?”', does: 'Reads your BMI, body fat and calorie target', group: 'info' },
  { say: '“Calories today”', does: 'Reads eaten vs target and remaining macros', group: 'info' },
  { say: '“What’s next?”', does: 'Tells you the upcoming exercise', group: 'info' },
  { say: '“Open diet” / “Open progress”', does: 'Navigates hands-free', group: 'info' },
  { say: '“Help”', does: 'Lists everything you can say', group: 'coach' },
];

export const WAKE_WORDS = ['hey coach', 'ok coach', 'hey fit', 'coach'];

export function stripWakeWord(text: string): { hadWake: boolean; text: string } {
  const t = normalizeSpeech(text);
  for (const w of WAKE_WORDS) {
    if (t.startsWith(w)) return { hadWake: true, text: t.slice(w.length).trim() };
  }
  return { hadWake: false, text: t };
}
