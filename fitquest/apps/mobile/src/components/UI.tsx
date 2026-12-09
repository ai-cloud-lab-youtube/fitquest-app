import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../lib/store';

/* ---------------- primitives ---------------- */

export function Card({
  children,
  className = '',
  glow,
  flat,
  pad,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  flat?: boolean;
  pad?: 'sm';
  onClick?: () => void;
}) {
  return (
    <div
      className={`card ${glow ? 'glow' : ''} ${flat ? 'flat' : ''} ${pad === 'sm' ? 'pad-sm' : ''} ${className}`}
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      {children}
    </div>
  );
}

export function CardTitle({ icon, title, right }: { icon?: string; title: string; right?: ReactNode }) {
  return (
    <div className="card-title">
      {icon && <span style={{ fontSize: 16 }}>{icon}</span>}
      <h3>{title}</h3>
      <div className="spacer" />
      {right}
    </div>
  );
}

export function Stat({ value, label, unit, color }: { value: ReactNode; label: string; unit?: string; color?: string }) {
  return (
    <div className="stat">
      <span className="v" style={color ? { color } : undefined}>
        {value}
        {unit && <span className="u"> {unit}</span>}
      </span>
      <span className="l">{label}</span>
    </div>
  );
}

export function Bar({ value, max, tone }: { value: number; max: number; tone?: 'cyan' | 'power' }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(max, 1)) * 100));
  return (
    <div className={`bar ${tone ?? ''}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => onChange(!on)} aria-pressed={on}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{label}</div>
        {hint && <div className="tiny mute" style={{ marginTop: 2 }}>{hint}</div>}
      </div>
      <span className={`switch ${on ? 'on' : ''}`} />
    </button>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grip" />
        {title && (
          <div className="row" style={{ marginBottom: 14 }}>
            <h2 className="h-md">{title}</h2>
            <button className="icon-btn spacer" onClick={onClose} aria-label="Close">✕</button>
          </div>
        )}
        {children}
      </div>
    </>
  );
}

export function Toast() {
  const toast = useApp((s) => s.toast);
  const clear = useApp((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clear, 3600);
    return () => clearTimeout(t);
  }, [toast, clear]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.kind === 'warn' ? 'warn' : ''}`} role="status">
      <span>{toast.kind === 'warn' ? '⚠️' : toast.kind === 'info' ? 'ℹ️' : '✅'}</span>
      <span>{toast.text}</span>
      <button onClick={clear}>Dismiss</button>
    </div>
  );
}

export function Empty({ icon = '🌱', text, action }: { icon?: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div style={{ fontSize: 30, marginBottom: 8 }}>{icon}</div>
      <div>{text}</div>
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Confetti({ run }: { run: boolean }) {
  if (!run) return null;
  const colors = ['#A3E635', '#22D3EE', '#F472B6', '#FBBF24', '#A78BFA'];
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {Array.from({ length: 26 }).map((_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${(i * 3.9 + 4) % 100}%`,
            top: -20,
            background: colors[i % colors.length],
            animationDelay: `${(i % 7) * 0.09}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Animated number that counts up when the value changes. */
export function Counter({ value, decimals = 0, duration = 700 }: { value: number; decimals?: number; duration?: number }) {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = value;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(a + (b - a) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{display.toFixed(decimals)}</>;
}

export function SectionHead({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <div className="row" style={{ margin: '18px 0 10px' }}>
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2 className="h-lg">{title}</h2>
      </div>
      <div className="spacer" />
      {right}
    </div>
  );
}
