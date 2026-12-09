import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACTIVITY_LABEL,
  BMI_LABEL,
  BODYTYPE_LABEL,
  GOAL_LABEL,
  buildBodyReport,
  calcBmi,
  bmiCategory,
  cmFromFeetInches,
  generatePlan,
  kgFromLb,
  lbFromKg,
  type ActivityLevel,
  type BodyType,
  type DietPreference,
  type Equipment,
  type Experience,
  type Goal,
  type InjuryFlag,
  type Profile,
  type Sex,
} from '@fitquest/core';
import { useApp } from '../lib/store';
import { loadDemo } from '../lib/demo';
import { coach } from '../lib/voice';
import { BmiGauge, MacroDonut } from '../components/Charts';
import { Card, CardTitle, Segmented, Stat } from '../components/UI';
import hero from '../assets/hero.jpg';
import goalLean from '../assets/goal-lean.jpg';
import goalMuscle from '../assets/goal-muscle.jpg';
import goalFit from '../assets/goal-fit.jpg';

const EQUIPMENT: { id: Equipment; label: string; icon: string }[] = [
  { id: 'none', label: 'Bodyweight only', icon: '🤸' },
  { id: 'dumbbells', label: 'Dumbbells', icon: '🏋️' },
  { id: 'barbell', label: 'Barbell', icon: '🔩' },
  { id: 'kettlebell', label: 'Kettlebell', icon: '🔔' },
  { id: 'bands', label: 'Resistance bands', icon: '➰' },
  { id: 'pullup_bar', label: 'Pull-up bar', icon: '🪜' },
  { id: 'bench', label: 'Bench / chair', icon: '🪑' },
  { id: 'machine', label: 'Gym machines', icon: '⚙️' },
];

const INJURIES: { id: InjuryFlag; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'knees', label: 'Knees' },
  { id: 'lower_back', label: 'Lower back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'wrists', label: 'Wrists' },
  { id: 'neck', label: 'Neck' },
  { id: 'ankles', label: 'Ankles' },
];

const BODY_TYPES: { id: BodyType; icon: string; hint: string }[] = [
  { id: 'thin', icon: '🪶', hint: 'Naturally slim, hard to gain' },
  { id: 'average', icon: '🙂', hint: 'Neither thin nor heavy' },
  { id: 'fit', icon: '⚡', hint: 'Already train, fairly lean' },
  { id: 'muscular', icon: '💪', hint: 'Solid muscle, stocky frame' },
  { id: 'heavy', icon: '🧸', hint: 'Carrying extra weight' },
];

const GOALS: { id: Goal; img?: string; hint: string; icon: string }[] = [
  { id: 'lose_fat', img: goalLean, hint: 'Drop fat, keep muscle', icon: '🔥' },
  { id: 'build_muscle', img: goalMuscle, hint: 'Size and strength', icon: '💪' },
  { id: 'get_fit', img: goalFit, hint: 'Tone up, feel strong', icon: '✨' },
  { id: 'endurance', img: goalLean, hint: 'Run further, breathe easier', icon: '🏃' },
  { id: 'maintain', hint: 'Stay healthy and consistent', icon: '🧘' },
];

const STEPS = ['You', 'Body', 'Build', 'Goal', 'Training', 'Diet', 'Plan'] as const;

export default function Onboarding() {
  const nav = useNavigate();
  const complete = useApp((s) => s.completeOnboarding);
  const showToast = useApp((s) => s.showToast);
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric');
  const [ft, setFt] = useState(5);
  const [inch, setInch] = useState(9);

  const [p, setP] = useState<Profile>({
    name: '',
    age: 28,
    sex: 'male',
    heightCm: 172,
    weightKg: 72,
    bodyType: 'average',
    goal: 'lose_fat',
    experience: 'beginner',
    daysPerWeek: 4,
    sessionMinutes: 40,
    equipment: ['none', 'dumbbells'],
    diet: 'veg',
    injuries: ['none'],
    activityLevel: 'light',
    units: 'metric',
  });

  const set = (patch: Partial<Profile>) => setP((prev) => ({ ...prev, ...patch }));
  const report = useMemo(() => buildBodyReport(p), [p]);
  const plan = useMemo(() => generatePlan(p, 1), [p]);

  const toggleIn = <T,>(arr: T[], v: T): T[] => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const canNext = () => {
    if (step === 0) return p.name.trim().length >= 1;
    if (step === 1) return p.age >= 13 && p.age <= 100 && p.heightCm >= 120 && p.heightCm <= 230 && p.weightKg >= 30 && p.weightKg <= 250;
    return true;
  };

  const finish = () => {
    complete({ ...p, units });
    coach.say(`Welcome ${p.name}. Your ${plan.programName} plan is ready. Let's get to work.`, { force: true });
    showToast('Plan created — welcome to FitQuest!');
    nav('/');
  };

  return (
    <div className="main-col" style={{ paddingBottom: 24 }}>
      <div className="screen" style={{ paddingTop: 'calc(var(--safe-t) + 16px)' }}>
        {/* progress */}
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="brand">
            <span className="brand-mark">F</span>
            <div>
              FitQuest
              <small>BUILD YOUR PLAN</small>
            </div>
          </div>
          <div className="spacer" />
          <button
            className="chip"
            onClick={() => {
              loadDemo();
              showToast('Demo athlete loaded — 34 days of history');
              nav('/');
            }}
          >
            Explore demo →
          </button>
        </div>

        <div className="row" style={{ gap: 4, marginBottom: 6 }}>
          {STEPS.map((s, i) => (
            <div
              key={s}
              style={{
                flex: 1, height: 4, borderRadius: 99,
                background: i <= step ? 'var(--lime)' : 'rgba(58,71,103,0.7)',
                transition: 'background 0.4s',
              }}
            />
          ))}
        </div>
        <div className="eyebrow" style={{ marginBottom: 14 }}>
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </div>

        {/* ---------------- step 0 ---------------- */}
        {step === 0 && (
          <div className="stack">
            <img src={hero} alt="Athlete training" className="hero-img" style={{ height: 230 }} />
            <h1 className="h-xl">
              Train with a coach<br />
              <span className="grad-text">that talks back.</span>
            </h1>
            <p className="small dim">
              Voice-controlled workouts, GPS walk &amp; run tracking, a BMI-based plan and a real diet — built around your body,
              your equipment and your goal.
            </p>
            <div className="field" style={{ marginTop: 6 }}>
              <label>What should your coach call you?</label>
              <input className="input" placeholder="Your name" value={p.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
            </div>
            <div className="grid-3" style={{ marginTop: 4 }}>
              {[
                { i: '🎙️', t: 'Voice commands' },
                { i: '📊', t: 'BMI + macros' },
                { i: '🛰️', t: 'GPS tracking' },
              ].map((x) => (
                <Card key={x.t} flat pad="sm" className="pop">
                  <div style={{ fontSize: 20 }}>{x.i}</div>
                  <div className="tiny" style={{ fontWeight: 800, marginTop: 4 }}>{x.t}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* ---------------- step 1 ---------------- */}
        {step === 1 && (
          <div className="stack">
            <h2 className="h-lg">The numbers we need</h2>
            <p className="small dim">These drive your BMI, calorie target and every rep we prescribe.</p>

            <Segmented value={units} options={[{ value: 'metric', label: 'Metric (cm / kg)' }, { value: 'imperial', label: 'Imperial (ft / lb)' }]} onChange={setUnits} />

            <div className="grid-2">
              <div className="field">
                <label>Age</label>
                <input className="input" type="number" inputMode="numeric" value={p.age} onChange={(e) => set({ age: +e.target.value })} />
              </div>
              <div className="field">
                <label>Sex (for BMR formula)</label>
                <select className="select" value={p.sex} onChange={(e) => set({ sex: e.target.value as Sex })}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Prefer not to say</option>
                </select>
              </div>
            </div>

            {units === 'metric' ? (
              <div className="grid-2">
                <div className="field">
                  <label>Height (cm)</label>
                  <input className="input" type="number" inputMode="decimal" value={p.heightCm} onChange={(e) => set({ heightCm: +e.target.value })} />
                </div>
                <div className="field">
                  <label>Weight (kg)</label>
                  <input className="input" type="number" inputMode="decimal" value={p.weightKg} onChange={(e) => set({ weightKg: +e.target.value })} />
                </div>
              </div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="field">
                    <label>Height (ft)</label>
                    <input className="input" type="number" value={ft} onChange={(e) => { setFt(+e.target.value); set({ heightCm: Math.round(cmFromFeetInches(+e.target.value, inch)) }); }} />
                  </div>
                  <div className="field">
                    <label>Height (in)</label>
                    <input className="input" type="number" value={inch} onChange={(e) => { setInch(+e.target.value); set({ heightCm: Math.round(cmFromFeetInches(ft, +e.target.value)) }); }} />
                  </div>
                </div>
                <div className="field">
                  <label>Weight (lb)</label>
                  <input className="input" type="number" defaultValue={Math.round(lbFromKg(p.weightKg))} onChange={(e) => set({ weightKg: +kgFromLb(+e.target.value).toFixed(1) })} />
                </div>
              </>
            )}

            <Card flat glow>
              <CardTitle icon="📏" title="Live BMI preview" right={<span className="badge lime">{BMI_LABEL[bmiCategory(calcBmi(p.weightKg, p.heightCm))]}</span>} />
              <BmiGauge bmi={calcBmi(p.weightKg, p.heightCm)} />
              <div className="tiny mute" style={{ marginTop: 6 }}>
                Healthy weight for your height: <b className="dim">{report.healthyWeightMinKg}–{report.healthyWeightMaxKg} kg</b>
              </div>
            </Card>

            <details className="card flat pad-sm">
              <summary className="small" style={{ fontWeight: 800, cursor: 'pointer' }}>
                Optional: tape measurements (much more accurate)
              </summary>
              <div className="grid-3" style={{ marginTop: 12 }}>
                <div className="field">
                  <label>Waist cm</label>
                  <input className="input" type="number" value={p.waistCm ?? ''} onChange={(e) => set({ waistCm: +e.target.value || undefined })} />
                </div>
                <div className="field">
                  <label>Neck cm</label>
                  <input className="input" type="number" value={p.neckCm ?? ''} onChange={(e) => set({ neckCm: +e.target.value || undefined })} />
                </div>
                <div className="field">
                  <label>Hip cm</label>
                  <input className="input" type="number" value={p.hipCm ?? ''} onChange={(e) => set({ hipCm: +e.target.value || undefined })} />
                </div>
              </div>
              <p className="tiny mute" style={{ marginTop: 8 }}>
                With waist + neck we use the US Navy method instead of estimating body fat from BMI.
              </p>
            </details>
          </div>
        )}

        {/* ---------------- step 2 ---------------- */}
        {step === 2 && (
          <div className="stack">
            <h2 className="h-lg">How is your body built?</h2>
            <p className="small dim">
              BMI alone misreads muscular people. Your build changes the macro split and how we interpret your numbers.
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {BODY_TYPES.map((b) => (
                <button key={b.id} onClick={() => set({ bodyType: b.id })} style={{ textAlign: 'left' }}>
                  <Card flat={p.bodyType !== b.id} glow={p.bodyType === b.id} pad="sm">
                    <div className="row">
                      <span style={{ fontSize: 22 }}>{b.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800 }}>{BODYTYPE_LABEL[b.id]}</div>
                        <div className="tiny mute">{b.hint}</div>
                      </div>
                      {p.bodyType === b.id && <span className="badge lime">selected</span>}
                    </div>
                  </Card>
                </button>
              ))}
            </div>
            {p.bodyType === 'muscular' && (
              <Card flat pad="sm" style={{ borderColor: 'rgba(34,211,238,0.4)' }}>
                <div className="tiny" style={{ color: 'var(--cyan)' }}>
                  Good call — we will lean on body-fat estimation and lean mass instead of BMI for you.
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ---------------- step 3 ---------------- */}
        {step === 3 && (
          <div className="stack">
            <h2 className="h-lg">What are you chasing?</h2>
            <div className="grid-2">
              {GOALS.map((g) => (
                <button key={g.id} onClick={() => set({ goal: g.id })} style={{ textAlign: 'left' }}>
                  <div className="tile" style={p.goal === g.id ? { borderColor: 'var(--lime)', boxShadow: '0 0 0 2px rgba(163,230,53,0.35)' } : undefined}>
                    {g.img ? <img src={g.img} alt="" /> : <div style={{ height: 108, display: 'grid', placeItems: 'center', fontSize: 34, background: 'linear-gradient(135deg,#1B2540,#131C31)' }}>{g.icon}</div>}
                    <div className="cap">
                      {GOAL_LABEL[g.id]}
                      <div className="tiny mute" style={{ fontWeight: 600 }}>{g.hint}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="field">
              <label>Target weight (optional)</label>
              <input className="input" type="number" value={p.targetWeightKg ?? ''} placeholder={`${report.healthyWeightMaxKg} kg suggested`} onChange={(e) => set({ targetWeightKg: +e.target.value || undefined })} />
            </div>
          </div>
        )}

        {/* ---------------- step 4 ---------------- */}
        {step === 4 && (
          <div className="stack">
            <h2 className="h-lg">Your training setup</h2>

            <div className="field">
              <label>Experience</label>
              <Segmented
                value={p.experience}
                options={[
                  { value: 'beginner', label: 'Beginner' },
                  { value: 'intermediate', label: 'Intermediate' },
                  { value: 'advanced', label: 'Advanced' },
                ]}
                onChange={(v) => set({ experience: v as Experience })}
              />
            </div>

            <Card flat pad="sm">
              <div className="row">
                <span className="small" style={{ fontWeight: 800 }}>Days per week</span>
                <span className="spacer badge lime">{p.daysPerWeek} days</span>
              </div>
              <input type="range" min={1} max={7} value={p.daysPerWeek} onChange={(e) => set({ daysPerWeek: +e.target.value })} />
              <div className="row">
                <span className="small" style={{ fontWeight: 800 }}>Minutes per session</span>
                <span className="spacer badge cyan">{p.sessionMinutes} min</span>
              </div>
              <input type="range" min={15} max={90} step={5} value={p.sessionMinutes} onChange={(e) => set({ sessionMinutes: +e.target.value })} />
              <div className="tiny mute">Split chosen for you: <b style={{ color: 'var(--lime)' }}>{plan.programName}</b></div>
            </Card>

            <div className="field">
              <label>Equipment you actually have</label>
              <div className="row wrap">
                {EQUIPMENT.map((e) => (
                  <button
                    key={e.id}
                    className={`chip ${p.equipment.includes(e.id) ? 'active' : ''}`}
                    onClick={() => set({ equipment: toggleIn(p.equipment, e.id) })}
                  >
                    {e.icon} {e.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Any pain or injuries? We will route around them.</label>
              <div className="row wrap">
                {INJURIES.map((i) => (
                  <button
                    key={i.id}
                    className={`chip ${p.injuries.includes(i.id) ? 'active-cyan' : ''}`}
                    onClick={() => {
                      if (i.id === 'none') return set({ injuries: ['none'] });
                      const next = toggleIn(p.injuries.filter((x) => x !== 'none'), i.id);
                      set({ injuries: next.length ? next : ['none'] });
                    }}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- step 5 ---------------- */}
        {step === 5 && (
          <div className="stack">
            <h2 className="h-lg">Food &amp; daily movement</h2>
            <div className="field">
              <label>Diet preference</label>
              <Segmented
                value={p.diet}
                options={[
                  { value: 'veg', label: 'Veg' },
                  { value: 'eggetarian', label: 'Egg' },
                  { value: 'nonveg', label: 'Non-veg' },
                  { value: 'vegan', label: 'Vegan' },
                ]}
                onChange={(v) => set({ diet: v as DietPreference })}
              />
            </div>
            <div className="field">
              <label>How active is your day outside workouts?</label>
              <div className="stack" style={{ gap: 6 }}>
                {(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((a) => (
                  <button key={a} className={`chip ${p.activityLevel === a ? 'active' : ''}`} style={{ textAlign: 'left', padding: '11px 14px' }} onClick={() => set({ activityLevel: a })}>
                    {ACTIVITY_LABEL[a]}
                  </button>
                ))}
              </div>
            </div>
            <Card flat pad="sm">
              <CardTitle icon="🔥" title="Estimated daily burn" />
              <div className="row" style={{ gap: 18 }}>
                <Stat value={report.bmr} label="BMR" unit="kcal" />
                <Stat value={report.tdee} label="Maintenance" unit="kcal" color="var(--cyan)" />
                <Stat value={report.targetCalories} label="Your target" unit="kcal" color="var(--lime)" />
              </div>
            </Card>
          </div>
        )}

        {/* ---------------- step 6: reveal ---------------- */}
        {step === 6 && (
          <div className="stack">
            <div>
              <div className="eyebrow">Your report, {p.name}</div>
              <h2 className="h-xl" style={{ marginTop: 4 }}>
                <span className="grad-text">{plan.programName}</span>
              </h2>
              <p className="small dim" style={{ marginTop: 6 }}>
                {p.daysPerWeek} days · {p.sessionMinutes} min · {GOAL_LABEL[p.goal]} · 12-week progression with a deload every 4th week.
              </p>
            </div>

            <Card glow>
              <CardTitle icon="📏" title={`BMI ${report.bmi} · ${report.bmiLabel}`} />
              <BmiGauge bmi={report.bmi} />
              <div className="grid-3" style={{ marginTop: 10 }}>
                <Stat value={`${report.bodyFatPct}%`} label="Body fat est." color="var(--magenta)" />
                <Stat value={`${report.leanMassKg}`} label="Lean mass" unit="kg" color="var(--cyan)" />
                <Stat value={report.ffmi ?? '—'} label="FFMI" color="var(--violet)" />
              </div>
              {report.muscularCaveat && (
                <p className="tiny" style={{ marginTop: 10, color: 'var(--cyan)' }}>
                  Your BMI sits high but your build is muscular — we are using lean mass, not BMI, to set your plan.
                </p>
              )}
            </Card>

            <Card>
              <CardTitle icon="🍽️" title={`${report.targetCalories} kcal / day`} right={<span className="badge amber">{report.idealWeeklyChangeKg > 0 ? '+' : ''}{report.idealWeeklyChangeKg} kg/wk</span>} />
              <MacroDonut macros={report.macros} />
              <div className="divider" />
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="badge cyan">💧 {report.waterLitres} L water</span>
                <span className="badge lime">🥩 {report.proteinPerKg} g/kg protein</span>
                <span className="badge violet">🌾 {report.macros.fibreG} g fibre</span>
              </div>
            </Card>

            {report.notes.length > 0 && (
              <Card flat pad="sm">
                <CardTitle icon="🩺" title="Coach notes" />
                <div className="stack" style={{ gap: 7 }}>
                  {report.notes.map((n, i) => (
                    <div key={i} className="tiny dim" style={{ borderLeft: '2px solid var(--lime)', paddingLeft: 9 }}>{n}</div>
                  ))}
                </div>
              </Card>
            )}

            <Card>
              <CardTitle icon="🗓️" title="Your week" />
              <div className="stack" style={{ gap: 6 }}>
                {plan.sessions.map((s, i) => (
                  <div key={s.id} className="row">
                    <span className="tiny mono mute" style={{ width: 30 }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}</span>
                    <span className="small" style={{ fontWeight: 700, flex: 1 }}>{s.title}</span>
                    <span className={`badge ${s.kind === 'cardio' ? 'cyan' : s.kind === 'rest' ? 'grey' : 'lime'}`}>{s.estimatedMinutes}m</span>
                  </div>
                ))}
              </div>
            </Card>

            <p className="tiny mute">
              Estimates use Mifflin–St Jeor / Katch–McArdle and the Deurenberg or US-Navy body-fat method. This is fitness guidance,
              not medical advice — check with a doctor before starting if you have any condition.
            </p>
          </div>
        )}

        {/* nav */}
        <div className="row" style={{ marginTop: 20, gap: 10 }}>
          {step > 0 && (
            <button className="btn btn-ghost" onClick={() => setStep((s) => s - 1)}>
              ← Back
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button className="btn btn-primary btn-lg" disabled={!canNext()} onClick={() => setStep((s) => s + 1)} style={{ flex: 1 }}>
              Continue →
            </button>
          ) : (
            <button className="btn btn-primary btn-lg" onClick={finish} style={{ flex: 1 }}>
              Start training 🚀
            </button>
          )}
        </div>
        {step === 0 && (
          <p className="tiny mute" style={{ marginTop: 12, textAlign: 'center' }}>
            Everything is stored on your device first. Sign in later to sync across devices.
          </p>
        )}
      </div>
    </div>
  );
}
