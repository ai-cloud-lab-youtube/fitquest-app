import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MotivationEngine, buildBodyReport, type VoiceParse } from '@fitquest/core';
import { coach } from './voice';
import { bus } from './bus';
import { useApp } from './store';
import { buzz } from './feedback';

const motivation = new MotivationEngine();
export const say = (t: string, interrupt = false) => coach.say(t, { interrupt });
export const motivate = (ctx: Parameters<MotivationEngine['next']>[0] = 'mid_set') => say(motivation.next(ctx), true);
export { motivation };

const SCREEN_MAP: Record<string, string> = {
  home: '/', dashboard: '/', plan: '/plan', workout: '/plan', diet: '/diet', food: '/diet',
  nutrition: '/diet', progress: '/progress', profile: '/profile', settings: '/profile',
  achievements: '/progress', badges: '/progress', cardio: '/cardio', walk: '/cardio',
  run: '/cardio', coach: '/library',
};

/** Global voice intent router. Mounted once inside the router. */
export function useVoiceCommands() {
  const nav = useNavigate();

  useEffect(() => {
    const off = coach.on((e) => {
      if (e.type !== 'command') return;
      const p: VoiceParse = e.parse;
      const s = useApp.getState();
      if (p.intent === 'unknown') {
        s.showToast(`Didn't catch “${p.raw}”. Say “help” for commands.`, 'warn');
        return;
      }
      s.bumpVoice();
      if (s.settings.haptics) buzz.light();

      switch (p.intent) {
        case 'start_workout': {
          const day = new Date().getDay();
          const idx = (day + 6) % 7;
          nav(`/workout/${idx}`);
          say('Starting your session. Let’s make it count.', true);
          break;
        }
        case 'done_set': bus.emit('workout:done'); break;
        case 'next': bus.emit('workout:next'); break;
        case 'previous': bus.emit('workout:prev'); break;
        case 'pause': bus.emit('workout:pause'); bus.emit('cardio:pause'); say('Paused. Take your time.'); break;
        case 'resume': bus.emit('workout:resume'); say('Back to work.'); break;
        case 'skip_exercise': bus.emit('workout:skip'); break;
        case 'add_time': bus.emit('workout:addtime', p.args.seconds ?? 30); say(`Added ${p.args.seconds ?? 30} seconds.`); break;
        case 'reduce_time': bus.emit('workout:addtime', -(Number(p.args.seconds) || 30)); break;
        case 'repeat_instructions': bus.emit('workout:repeat'); break;
        case 'how_to': bus.emit('workout:howto'); break;
        case 'time_left': bus.emit('workout:timeleft'); break;
        case 'stop_workout': bus.emit('workout:stop'); break;
        case 'motivate': motivate('hard_set'); break;
        case 'start_walk': nav('/cardio?type=walk&autostart=1'); break;
        case 'start_run': nav('/cardio?type=run&autostart=1'); break;
        case 'stop_tracking': bus.emit('cardio:stop'); break;
        case 'log_water': {
          const ml = Number(p.args.ml) || 250;
          s.addWater(ml);
          s.showToast(`+${ml} ml water logged`);
          say(`${ml} millilitres logged. Keep it up.`);
          break;
        }
        case 'log_weight': {
          const kg = Number(p.args.kg);
          if (kg > 20 && kg < 400) {
            s.logWeight(kg);
            s.showToast(`Weight logged: ${kg} kg — plan re-tuned`);
            say(`Logged ${kg} kilos. Your plan has been updated.`);
          }
          break;
        }
        case 'my_bmi': {
          if (!s.profile) { say('Set up your profile first.'); break; }
          const r = buildBodyReport(s.profile);
          nav('/progress');
          say(`Your B M I is ${r.bmi}, which is ${r.bmiLabel}. Estimated body fat ${r.bodyFatPct} percent. Daily target ${r.targetCalories} calories with ${r.macros.proteinG} grams of protein.`, true);
          break;
        }
        case 'calories_today': {
          const d = s.daily[new Date().toISOString().slice(0, 10)];
          const target = s.plan?.nutrition.calories ?? 2000;
          const eaten = d?.caloriesEaten ?? 0;
          nav('/diet');
          say(`You have eaten ${eaten} of ${target} calories. ${Math.max(0, target - eaten)} remaining.`, true);
          break;
        }
        case 'whats_next': bus.emit('workout:howto'); break;
        case 'stats': nav('/progress'); say('Here is your progress.'); break;
        case 'open': {
          const target = SCREEN_MAP[String(p.args.screen)] ?? '/';
          nav(target);
          say(`Opening ${p.args.screen}.`);
          break;
        }
        case 'coach_on':
          s.setSettings({ coachVoice: true });
          coach.configure({ enabled: true });
          coach.say('Coach is on. I am with you.', { force: true });
          break;
        case 'coach_off':
          s.setSettings({ coachVoice: false });
          coach.configure({ enabled: false });
          coach.stopSpeaking();
          s.showToast('Voice coach muted');
          break;
        case 'help':
          window.dispatchEvent(new CustomEvent('fitquest:voice-help'));
          say('Here is everything you can say.');
          break;
      }
    });
    return () => {
      off();
    };
  }, [nav]);
}
