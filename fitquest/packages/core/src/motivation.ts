/**
 * Motivation engine — context-aware lines the voice coach speaks.
 * No repeats until a pack is exhausted, so it never sounds like a broken record.
 */

export type MotivationContext =
  | 'welcome'
  | 'warmup'
  | 'set_start'
  | 'mid_set'
  | 'hard_set'
  | 'rest'
  | 'halfway'
  | 'last_set'
  | 'finish'
  | 'cardio'
  | 'streak'
  | 'comeback'
  | 'pr'
  | 'idle';

export const MOTIVATION: Record<MotivationContext, string[]> = {
  welcome: [
    'Welcome back. Today you get one percent better. Let’s go.',
    'Your only competition is yesterday’s you. Ready?',
    'Show up, do the work, feel amazing. That is the whole deal.',
    'The hardest part is starting, and you already did that.',
  ],
  warmup: [
    'Easy now. Wake the joints up, no heroics yet.',
    'Warm muscles are strong muscles. Take this seriously.',
    'Breathe deep. Let the blood find every muscle.',
    'Think of this as the runway. The take-off comes next.',
  ],
  set_start: [
    'Brace, breathe, and make this set count.',
    'Perfect form first. The weight is just a passenger.',
    'Own every inch of this rep.',
    'Smooth and controlled. You are in charge here.',
    'Quality over speed. Always.',
  ],
  mid_set: [
    'That’s it, keep the rhythm.',
    'Strong. Keep that tension.',
    'You are exactly where you need to be.',
    'Breathe out on the effort. Beautiful.',
    'Feel that muscle working. That is the signal to grow.',
  ],
  hard_set: [
    'This is the rep that changes you. Push!',
    'It is supposed to be hard. That is how you know it is working.',
    'Two more. You have more in the tank than you think.',
    'Discomfort is temporary. Progress is permanent.',
    'Do not negotiate with yourself now. Finish the rep.',
    'Champions are built in the reps nobody sees.',
  ],
  rest: [
    'Breathe. Shake it out. You earned this rest.',
    'Recover well, then hit the next set harder.',
    'Sip some water. Reset your posture.',
    'That was solid. Let your heart rate come down.',
    'Rest is part of the training, not a break from it.',
  ],
  halfway: [
    'Halfway done. The hard part is behind you.',
    'You are halfway to a better version of yourself.',
    'Momentum is on your side now. Keep rolling.',
    'Do not stop at halfway. Not today.',
  ],
  last_set: [
    'Last set. Leave nothing behind.',
    'This is the one you will remember. Make it your best.',
    'Everything you have, right here.',
    'Finish strong. Future you is watching.',
  ],
  finish: [
    'Session complete. That is discipline, not motivation.',
    'Done. You just proved a promise to yourself.',
    'That is another brick in the wall. Proud of you.',
    'Workout logged. Recovery starts now — eat and sleep well.',
    'You did what most people only plan to do. Well done.',
  ],
  cardio: [
    'Relax the shoulders. Quick, light steps.',
    'Find your rhythm and let your mind wander.',
    'Every stride is a deposit in your heart’s account.',
    'Strong pace. You look like you know what you are doing.',
    'Breathe in for two steps, out for two.',
    'The road does not care how you feel. Keep moving.',
  ],
  streak: [
    'Another day on the streak. This is who you are now.',
    'Consistency is beating intensity. Keep the chain alive.',
    'Look at that streak. That is character, built daily.',
  ],
  comeback: [
    'Welcome back. No guilt, just the next rep.',
    'Missing a day is human. Returning is what matters.',
    'The plan waited for you. Let’s pick it up gently.',
  ],
  pr: [
    'New personal record! That is real, measurable progress.',
    'You just outdid your old self. Remember this feeling.',
    'Record broken. Your body adapted. Now we push again.',
  ],
  idle: [
    'A ten minute walk still counts. Start small.',
    'You do not need motivation. You need a first step.',
    'Five minutes. That is all I am asking for today.',
  ],
};

export const MICRO_QUOTES = [
  'Discipline is choosing what you want most over what you want now.',
  'The body achieves what the mind believes.',
  'Small hinges swing big doors.',
  'You do not have to be extreme, just consistent.',
  'Strength does not come from the body. It comes from the will.',
  'The pain you feel today is the strength you feel tomorrow.',
  'Do something today that your future self will thank you for.',
  'Motivation gets you started. Habit keeps you going.',
  'Fall in love with the process and the results will follow.',
  'A one hour workout is four percent of your day. No excuses.',
  'Sweat is just fat crying.',
  'Progress, not perfection.',
];

/** Non-repeating shuffle bag per context. */
export class MotivationEngine {
  private bags = new Map<MotivationContext, string[]>();
  private lastLine = '';

  next(ctx: MotivationContext): string {
    let bag = this.bags.get(ctx);
    if (!bag || bag.length === 0) {
      bag = [...MOTIVATION[ctx]];
      // Fisher–Yates
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // avoid immediate repeats across refills
      if (bag[bag.length - 1] === this.lastLine && bag.length > 1) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
      this.bags.set(ctx, bag);
    }
    const line = bag.pop() as string;
    this.lastLine = line;
    return line;
  }

  /** Line for a given point in the session, 0..1 */
  forProgress(p: number, isLastSet: boolean, rpe: number): string {
    if (isLastSet) return this.next('last_set');
    if (rpe >= 8) return this.next('hard_set');
    if (p >= 0.45 && p <= 0.6) return this.next('halfway');
    return this.next(Math.random() > 0.5 ? 'mid_set' : 'set_start');
  }
}

export const randomQuote = () => MICRO_QUOTES[Math.floor(Math.random() * MICRO_QUOTES.length)];
