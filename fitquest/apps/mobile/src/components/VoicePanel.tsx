import { useEffect, useRef, useState } from 'react';
import { COMMAND_HELP } from '@fitquest/core';
import { coach, isNative } from '../lib/voice';
import { useApp } from '../lib/store';
import { Card, CardTitle, Sheet } from './UI';

export function useVoiceState() {
  const [listening, setListening] = useState(coach.listening);
  const [speaking, setSpeaking] = useState(false);
  const [partial, setPartial] = useState('');
  const [last, setLast] = useState<{ text: string; intent: string; ok: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return coach.on((e) => {
      if (e.type === 'listening') setListening(e.on);
      if (e.type === 'speaking') setSpeaking(e.on);
      if (e.type === 'partial') setPartial(e.text);
      if (e.type === 'error') setError(e.message);
      if (e.type === 'unsupported')
        setError(
          e.feature === 'stt'
            ? 'Live microphone is not available in this browser. Type a command below — everything still works.'
            : 'Speech playback is unavailable here. Coach lines will appear as text.',
        );
      if (e.type === 'command') {
        setPartial('');
        setLast({ text: e.parse.raw, intent: e.parse.intent, ok: e.parse.intent !== 'unknown' });
      }
    });
  }, []);

  return { listening, speaking, partial, last, error, setError };
}

export function VoiceOrb() {
  const { listening, speaking } = useVoiceState();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener('fitquest:voice-help', h);
    return () => window.removeEventListener('fitquest:voice-help', h);
  }, []);

  return (
    <>
      <div className="orb-wrap">
        <button
          className={`orb ${listening ? 'listening' : ''} ${speaking ? 'speaking' : ''}`}
          onClick={() => setOpen(true)}
          aria-label="Open voice coach"
        >
          {speaking ? '🔊' : listening ? '🎙️' : '🎙'}
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Voice Coach">
        <VoicePanel />
      </Sheet>
    </>
  );
}

export function VoicePanel({ compact = false }: { compact?: boolean }) {
  const { listening, speaking, partial, last, error, setError } = useVoiceState();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const [typed, setTyped] = useState('');
  const [showAll, setShowAll] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const quick = ['Start workout', 'Motivate me', 'Start run', 'Log water 500 ml', "What's my BMI?", 'Calories today'];

  const toggle = async () => {
    setError(null);
    const ok = await coach.toggleListening();
    if (!ok && !coach.sttReady) {
      setError('Microphone unavailable here — type your command instead.');
      inputRef.current?.focus();
    }
  };

  return (
    <div className="voice-panel">
      <Card flat pad="sm">
        <div className="row">
          <button className={`btn ${listening ? 'btn-power' : 'btn-primary'}`} onClick={toggle} style={{ flex: 1 }}>
            {listening ? '⏹ Stop listening' : '🎙 Start listening'}
          </button>
          <button
            className={`icon-btn ${settings.coachVoice ? 'on' : 'muted'}`}
            onClick={() => {
              const next = !settings.coachVoice;
              setSettings({ coachVoice: next });
              coach.configure({ enabled: next });
              if (!next) coach.stopSpeaking();
              else coach.say('Coach on.', { force: true });
            }}
            title={settings.coachVoice ? 'Mute coach' : 'Unmute coach'}
          >
            {settings.coachVoice ? '🔊' : '🔇'}
          </button>
        </div>

        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          {listening && (
            <div className="wave" aria-hidden>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <i key={i} style={{ animationDelay: `${i * 0.11}s`, height: `${30 + ((i * 37) % 60)}%` }} />
              ))}
            </div>
          )}
          <span className="tiny mute">
            {speaking ? 'Coach is speaking…' : listening ? 'Listening — try “done”, “next”, “motivate me”' : isNative ? 'Tap to talk to your coach' : 'Works in Chrome / Edge / Android'}
          </span>
        </div>
      </Card>

      {(partial || last) && (
        <div className="transcript">
          {partial ? (
            <>
              <span className="mute">… </span>
              {partial}
            </>
          ) : last ? (
            <>
              <div className="tiny mute" style={{ marginBottom: 3 }}>YOU SAID</div>
              “{last.text}”
              <div className="tiny" style={{ marginTop: 5, color: last.ok ? 'var(--lime)' : 'var(--warn)' }}>
                {last.ok ? `→ ${last.intent.replace(/_/g, ' ')}` : '→ not recognised, try “help”'}
              </div>
            </>
          ) : null}
        </div>
      )}

      {error && (
        <div className="card pad-sm" style={{ borderColor: 'rgba(251,191,36,0.45)', background: 'rgba(251,191,36,0.08)' }}>
          <div className="tiny" style={{ color: 'var(--warn)' }}>{error}</div>
        </div>
      )}

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!typed.trim()) return;
          coach.submitText(typed.trim());
          setTyped('');
        }}
      >
        <input
          ref={inputRef}
          className="input"
          placeholder="Type a command… e.g. add 30 seconds"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-label="Type a voice command"
        />
        <button className="btn btn-primary" type="submit">Send</button>
      </form>

      <div className="chip-row">
        {quick.map((q) => (
          <button key={q} className="chip" onClick={() => coach.submitText(q)}>
            {q}
          </button>
        ))}
      </div>

      {!compact && (
        <Card flat pad="sm">
          <CardTitle
            icon="📖"
            title="Everything you can say"
            right={
              <button className="btn btn-sm btn-ghost" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Less' : `All ${COMMAND_HELP.length}`}
              </button>
            }
          />
          <div className="stack" style={{ gap: 7 }}>
            {(showAll ? COMMAND_HELP : COMMAND_HELP.slice(0, 6)).map((c) => (
              <button
                key={c.say}
                className="row"
                style={{ textAlign: 'left', width: '100%' }}
                onClick={() => coach.submitText(c.say.replace(/[“”]/g, '').split(' / ')[0])}
              >
                <span className="small" style={{ color: 'var(--lime)', fontWeight: 700, minWidth: 148 }}>{c.say}</span>
                <span className="tiny dim">{c.does}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
