import { useEffect } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { useApp, useGamification, useToday, useStepGoal } from './lib/store';
import { coach } from './lib/voice';
import { useVoiceCommands } from './lib/useVoice';
import { Toast } from './components/UI';
import { VoiceOrb, VoicePanel } from './components/VoicePanel';
import { Ring } from './components/Charts';
import Home from './screens/Home';
import Onboarding from './screens/Onboarding';
import PlanScreen from './screens/Plan';
import WorkoutPlayer from './screens/Workout';
import Cardio from './screens/Cardio';
import Diet from './screens/Diet';
import ProgressScreen from './screens/Progress';
import Library from './screens/Library';
import ProfileScreen from './screens/Profile';

const TABS = [
  { to: '/', icon: '🏠', label: 'Today' },
  { to: '/plan', icon: '🗓️', label: 'Plan' },
  { to: '/cardio', icon: '🏃', label: 'Cardio' },
  { to: '/diet', icon: '🍽️', label: 'Diet' },
  { to: '/progress', icon: '📈', label: 'Progress' },
];

const RAIL_EXTRA = [
  { to: '/library', icon: '📚', label: 'Exercise Library' },
  { to: '/profile', icon: '⚙️', label: 'Profile & Settings' },
];

export default function App() {
  const onboarded = useApp((s) => s.onboarded);
  const settings = useApp((s) => s.settings);
  const loc = useLocation();
  const nav = useNavigate();
  useVoiceCommands();

  // keep the voice engine in sync with settings
  useEffect(() => {
    coach.configure({
      enabled: settings.coachVoice,
      rate: settings.voiceRate,
      pitch: settings.voicePitch,
      lang: settings.voiceLang,
      voiceName: settings.voiceName,
    });
  }, [settings.coachVoice, settings.voiceRate, settings.voicePitch, settings.voiceLang, settings.voiceName]);

  // native shell polish + hardware back button
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: '#0B1020' }).catch(() => {});
    void SplashScreen.hide().catch(() => {});
    const sub = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else void CapApp.exitApp();
    });
    return () => {
      void sub.then((h) => h.remove());
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [loc.pathname]);

  const isPlayer = loc.pathname.startsWith('/workout');

  if (!onboarded && !isPlayer) {
    return (
      <>
        <Ambient />
        <Routes>
          <Route path="*" element={<Onboarding />} />
        </Routes>
        <Toast />
      </>
    );
  }

  if (isPlayer) {
    return (
      <>
        <Routes>
          <Route path="/workout/:day" element={<WorkoutPlayer />} />
        </Routes>
        <Toast />
      </>
    );
  }

  return (
    <>
      <Ambient />
      <div className="shell">
        <SideRail />
        <div className="main-col">
          <Header />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/plan" element={<PlanScreen />} />
            <Route path="/cardio" element={<Cardio />} />
            <Route path="/diet" element={<Diet />} />
            <Route path="/progress" element={<ProgressScreen />} />
            <Route path="/library" element={<Library />} />
            <Route path="/profile" element={<ProfileScreen />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </div>
        <CoachRail />
      </div>
      <nav className="tabbar">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
            <span className="ic">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
      <VoiceOrb />
      <Toast />
    </>
  );
}

function Ambient() {
  return (
    <div className="ambient" aria-hidden>
      <span className="aurora a" />
      <span className="aurora b" />
      <span className="aurora c" />
    </div>
  );
}

function Header() {
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const profile = useApp((s) => s.profile);
  const nav = useNavigate();
  const g = useGamification();

  return (
    <header className="app-head">
      <div className="brand">
        <span className="brand-mark">F</span>
        <div>
          FitQuest
          <small>VOICE COACH</small>
        </div>
      </div>
      <div className="head-actions">
        <button className="chip" onClick={() => nav('/progress')} title="Your level and streak">
          🔥 {g.streakDays} · L{g.level}
        </button>
        <button
          className={`icon-btn ${settings.coachVoice ? 'on' : 'muted'}`}
          onClick={() => {
            const next = !settings.coachVoice;
            setSettings({ coachVoice: next });
            coach.configure({ enabled: next });
            if (!next) coach.stopSpeaking();
            else coach.say('Voice coach on.', { force: true });
          }}
          aria-label={settings.coachVoice ? 'Mute voice coach' : 'Unmute voice coach'}
          title={settings.coachVoice ? 'Voice coach on' : 'Voice coach muted'}
        >
          {settings.coachVoice ? '🔊' : '🔇'}
        </button>
        <button className="icon-btn" onClick={() => nav('/profile')} aria-label="Profile">
          {(profile?.name ?? 'U').slice(0, 1).toUpperCase()}
        </button>
      </div>
    </header>
  );
}

function SideRail() {
  const g = useGamification();
  const profile = useApp((s) => s.profile);
  return (
    <aside className="side-rail">
      <div className="brand" style={{ fontSize: 22 }}>
        <span className="brand-mark" style={{ width: 36, height: 36, fontSize: 19 }}>F</span>
        <div>
          FitQuest
          <small>HYBRID · WEB + ANDROID</small>
        </div>
      </div>

      <nav className="rail-nav">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
            <span className="ic">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
        <div className="divider" />
        {RAIL_EXTRA.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? 'on' : '')}>
            <span className="ic">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>

      <div className="spacer" />
      <div className="card pad-sm flat">
        <div className="eyebrow">Athlete</div>
        <div style={{ fontWeight: 800, marginTop: 4 }}>{profile?.name ?? 'You'}</div>
        <div className="tiny mute" style={{ marginTop: 2 }}>
          Level {g.level} · {g.levelName}
        </div>
        <div className="bar" style={{ marginTop: 8 }}>
          <i style={{ width: `${((g.xp - g.currentLevelXp) / Math.max(g.nextLevelXp - g.currentLevelXp, 1)) * 100}%` }} />
        </div>
        <div className="tiny mute mono" style={{ marginTop: 5 }}>
          {g.xp.toLocaleString()} / {g.nextLevelXp.toLocaleString()} XP
        </div>
      </div>
    </aside>
  );
}

function CoachRail() {
  const today = useToday();
  const goal = useStepGoal();
  const plan = useApp((s) => s.plan);
  return (
    <aside className="coach-rail">
      <div className="eyebrow" style={{ marginBottom: 10 }}>Live coach</div>
      <VoicePanel compact />
      <div className="card pad-sm flat" style={{ marginTop: 14 }}>
        <div className="row">
          <Ring value={today.steps} max={goal} size={92} stroke={9} center={today.steps.toLocaleString()} sub="steps" />
          <div className="stack" style={{ gap: 8, flex: 1 }}>
            <div>
              <div className="tiny mute">ACTIVE</div>
              <b className="mono">{today.activeMinutes} min</b>
            </div>
            <div>
              <div className="tiny mute">BURNED</div>
              <b className="mono" style={{ color: 'var(--amber)' }}>{today.caloriesBurned} kcal</b>
            </div>
            <div>
              <div className="tiny mute">TARGET</div>
              <b className="mono" style={{ color: 'var(--cyan)' }}>{plan?.nutrition.calories ?? '—'} kcal</b>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
