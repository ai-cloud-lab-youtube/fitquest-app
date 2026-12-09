import { useId, useMemo, useState } from 'react';
import { BMI_COLOR, bmiCategory, type GeoPoint, type Macros } from '@fitquest/core';

/* ============================ progress ring ============================ */

export function Ring({
  value,
  max,
  size = 132,
  stroke = 12,
  colors = ['#A3E635', '#22D3EE'],
  center,
  sub,
  track = 'rgba(38,50,79,0.85)',
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  colors?: [string, string] | string[];
  center?: string;
  sub?: string;
  track?: string;
}) {
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / Math.max(max, 1)));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            {colors.map((col, i) => (
              <stop key={i} offset={`${(i / Math.max(colors.length - 1, 1)) * 100}%`} stopColor={col} />
            ))}
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#ring-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="ring-center">
        <div className="v">{center}</div>
        {sub && <div className="l">{sub}</div>}
      </div>
    </div>
  );
}

/* ============================ multi-ring ============================ */

export function MultiRing({
  rings,
  size = 150,
}: {
  rings: { value: number; max: number; colors: string[]; label: string }[];
  size?: number;
}) {
  const stroke = 11;
  const gap = 5;
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          {rings.map((r, i) => (
            <linearGradient key={i} id={`mr-${i}-${r.label.replace(/\W/g, '')}`} x1="0" y1="0" x2="1" y2="1">
              {r.colors.map((c, j) => (
                <stop key={j} offset={`${(j / Math.max(r.colors.length - 1, 1)) * 100}%`} stopColor={c} />
              ))}
            </linearGradient>
          ))}
        </defs>
        {rings.map((r, i) => {
          const rad = (size - stroke) / 2 - i * (stroke + gap);
          if (rad <= 4) return null;
          const c = 2 * Math.PI * rad;
          const pct = Math.max(0, Math.min(1, r.value / Math.max(r.max, 1)));
          return (
            <g key={i}>
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="rgba(38,50,79,0.8)" strokeWidth={stroke} />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={rad}
                fill="none"
                stroke={`url(#mr-${i}-${r.label.replace(/\W/g, '')})`}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)' }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============================ line chart ============================ */

export interface Series {
  name: string;
  color: string;
  values: (number | null)[];
  unit?: string;
  dashed?: boolean;
}

export function LineChart({
  series,
  labels,
  height = 170,
  goal,
  goalLabel,
  yZero = false,
}: {
  series: Series[];
  labels: string[];
  height?: number;
  goal?: number;
  goalLabel?: string;
  yZero?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const W = 320;
  const H = height;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 24;

  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  if (goal != null) all.push(goal);
  const rawMin = all.length ? Math.min(...all) : 0;
  const rawMax = all.length ? Math.max(...all) : 1;
  const min = yZero ? 0 : rawMin - (rawMax - rawMin || 1) * 0.18;
  const max = rawMax + (rawMax - rawMin || 1) * 0.18;
  const n = labels.length;
  const x = (i: number) => padL + (i * (W - padL - padR)) / Math.max(n - 1, 1);
  const y = (v: number) => padT + (1 - (v - min) / Math.max(max - min, 0.001)) * (H - padT - padB);

  const ticks = [min, (min + max) / 2, max];

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const rel = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((rel - padL) / (W - padL - padR)) * (n - 1));
          setHover(Math.max(0, Math.min(n - 1, i)));
        }}
      >
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`area-${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.34" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} y1={y(t)} x2={W - padR} y2={y(t)} stroke="rgba(58,71,103,0.45)" strokeWidth="1" strokeDasharray={i === 0 ? '' : '3 4'} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" fontSize="8.5" fill="#6C7B99" fontWeight="700">
              {Math.abs(t) >= 1000 ? `${(t / 1000).toFixed(1)}k` : t.toFixed(t % 1 === 0 ? 0 : 1)}
            </text>
          </g>
        ))}

        {goal != null && (
          <g>
            <line x1={padL} y1={y(goal)} x2={W - padR} y2={y(goal)} stroke="#FBBF24" strokeWidth="1.4" strokeDasharray="5 4" opacity="0.85" />
            <text x={W - padR} y={y(goal) - 5} textAnchor="end" fontSize="8.5" fill="#FBBF24" fontWeight="800">
              {goalLabel ?? `goal ${goal}`}
            </text>
          </g>
        )}

        {series.map((s, si) => {
          const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v)] as [number, number])).filter(Boolean) as [number, number][];
          if (!pts.length) return null;
          const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
          const area = `${d} L ${pts[pts.length - 1][0]} ${H - padB} L ${pts[0][0]} ${H - padB} Z`;
          const last = pts[pts.length - 1];
          return (
            <g key={si}>
              {!s.dashed && <path d={area} fill={`url(#area-${id}-${si})`} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
              {pts.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r={hover === i ? 4 : 2.4} fill="#0B1020" stroke={s.color} strokeWidth="2" />
              ))}
              {/* direct label at the end of each line — no legend hunting */}
              <text x={Math.min(last[0] + 5, W - 2)} y={last[1] - 6} fontSize="8.5" fill={s.color} fontWeight="800" textAnchor="end">
                {s.name}
              </text>
            </g>
          );
        })}

        {labels.map((l, i) =>
          i % Math.ceil(n / 7) === 0 || i === n - 1 ? (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="8.5" fill="#6C7B99" fontWeight="700">
              {l}
            </text>
          ) : null,
        )}

        {hover != null && (
          <line x1={x(hover)} y1={padT} x2={x(hover)} y2={H - padB} stroke="rgba(234,240,251,0.35)" strokeWidth="1" />
        )}
      </svg>

      {hover != null && (
        <div
          className="card pad-sm"
          style={{
            position: 'absolute', top: 0, left: `${(x(hover) / W) * 100}%`,
            transform: 'translate(-50%, -6px)', pointerEvents: 'none', padding: '7px 10px',
            background: 'rgba(7,11,22,0.96)', minWidth: 92, zIndex: 5,
          }}
        >
          <div className="tiny mute" style={{ fontWeight: 800 }}>{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.name} className="row tiny" style={{ gap: 6, marginTop: 3 }}>
              <span style={{ width: 7, height: 7, borderRadius: 3, background: s.color, flex: 'none' }} />
              <span className="dim">{s.name}</span>
              <b className="mono spacer">{s.values[hover] == null ? '—' : `${s.values[hover]}${s.unit ?? ''}`}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================ bar chart ============================ */

export function BarChart({
  data,
  goal,
  height = 150,
  unit = '',
}: {
  data: { label: string; value: number; color?: string }[];
  goal?: number;
  height?: number;
  unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1) * 1.15;
  const W = 320;
  const H = height;
  const padB = 22;
  const padT = 16;
  const bw = (W - 16) / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="bar-lime" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A3E635" />
          <stop offset="100%" stopColor="#4D7C0F" />
        </linearGradient>
        <linearGradient id="bar-cyan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>
      </defs>
      {goal != null && (
        <g>
          <line x1={8} y1={padT + (1 - goal / max) * (H - padT - padB)} x2={W - 8} y2={padT + (1 - goal / max) * (H - padT - padB)} stroke="#FBBF24" strokeWidth="1.3" strokeDasharray="5 4" />
          <text x={W - 8} y={padT + (1 - goal / max) * (H - padT - padB) - 4} textAnchor="end" fontSize="8.5" fill="#FBBF24" fontWeight="800">
            target {goal.toLocaleString()}
          </text>
        </g>
      )}
      {data.map((d, i) => {
        const h = Math.max(2, (d.value / max) * (H - padT - padB));
        const bx = 8 + i * bw + bw * 0.16;
        const w = bw * 0.68;
        const by = H - padB - h;
        const fill = d.color ?? (goal != null && d.value >= goal ? 'url(#bar-lime)' : 'url(#bar-cyan)');
        return (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={bx} y={padT} width={w} height={H - padT - padB} rx="6" fill="rgba(38,50,79,0.4)" />
            <rect x={bx} y={by} width={w} height={h} rx="6" fill={fill} style={{ transition: 'y 0.6s cubic-bezier(0.22,1,0.36,1), height 0.6s' }} />
            {(hover === i || d.value > 0) && (
              <text x={bx + w / 2} y={by - 4} textAnchor="middle" fontSize="8" fill="#A7B4CE" fontWeight="800">
                {d.value >= 1000 ? `${(d.value / 1000).toFixed(1)}k` : d.value}{unit}
              </text>
            )}
            <text x={bx + w / 2} y={H - 7} textAnchor="middle" fontSize="8.5" fill="#6C7B99" fontWeight="700">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ============================ BMI gauge ============================ */

export function BmiGauge({ bmi, height = 74 }: { bmi: number; height?: number }) {
  const bands = [
    { to: 18.5, color: '#38BDF8', label: 'Under' },
    { to: 25, color: '#22C55E', label: 'Healthy' },
    { to: 30, color: '#FACC15', label: 'Over' },
    { to: 35, color: '#FB923C', label: 'Obese I' },
    { to: 42, color: '#EF4444', label: 'Obese II+' },
  ];
  const lo = 13;
  const hi = 42;
  const pos = Math.max(0, Math.min(1, (bmi - lo) / (hi - lo)));
  const W = 320;
  let acc = lo;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
      {bands.map((b, i) => {
        const x1 = ((acc - lo) / (hi - lo)) * W;
        const x2 = ((b.to - lo) / (hi - lo)) * W;
        acc = b.to;
        return (
          <g key={i}>
            <rect x={x1 + 1} y={26} width={Math.max(0, x2 - x1 - 2)} height={13} rx="6" fill={b.color} opacity={bmi >= (i === 0 ? lo : bands[i - 1].to) && bmi < b.to ? 1 : 0.38} />
            <text x={(x1 + x2) / 2} y={54} textAnchor="middle" fontSize="8" fill="#6C7B99" fontWeight="800">
              {b.label}
            </text>
            <text x={x2} y={20} textAnchor="middle" fontSize="8" fill="#6C7B99" fontWeight="700">
              {b.to}
            </text>
          </g>
        );
      })}
      <g style={{ transition: 'transform 0.8s cubic-bezier(0.22,1,0.36,1)' }} transform={`translate(${pos * W},0)`}>
        <path d="M 0 22 L -6 10 L 6 10 Z" fill={BMI_COLOR[bmiCategory(bmi)]} />
        <rect x={-23} y={-6} width={46} height={17} rx="8" fill={BMI_COLOR[bmiCategory(bmi)]} />
        <text x={0} y={6} textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#07160A">
          {bmi.toFixed(1)}
        </text>
      </g>
    </svg>
  );
}

/* ============================ macro donut ============================ */

export function MacroDonut({ macros, size = 128 }: { macros: Macros; size?: number }) {
  const parts = [
    { name: 'Protein', g: macros.proteinG, kcal: macros.proteinG * 4, color: '#A3E635' },
    { name: 'Carbs', g: macros.carbsG, kcal: macros.carbsG * 4, color: '#22D3EE' },
    { name: 'Fat', g: macros.fatG, kcal: macros.fatG * 9, color: '#F472B6' },
  ];
  const total = Math.max(1, parts.reduce((a, p) => a + p.kcal, 0));
  const stroke = 15;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="row" style={{ gap: 14 }}>
      <div className="ring-wrap" style={{ width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(38,50,79,0.8)" strokeWidth={stroke} />
          {parts.map((p) => {
            const len = (p.kcal / total) * c;
            const el = (
              <circle
                key={p.name}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                style={{ transition: 'stroke-dasharray 0.7s' }}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="ring-center">
          <div className="v" style={{ fontSize: 21 }}>{macros.calories}</div>
          <div className="l">kcal</div>
        </div>
      </div>
      <div className="stack" style={{ gap: 8, flex: 1 }}>
        {parts.map((p) => (
          <div key={p.name} className="row" style={{ gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: 3, background: p.color, flex: 'none' }} />
            <span className="small dim" style={{ flex: 1 }}>{p.name}</span>
            <b className="mono small">{p.g} g</b>
            <span className="tiny mute mono">{Math.round((p.kcal / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================ GPS route ============================ */

export function RouteMap({ points, height = 190, live = false }: { points: GeoPoint[]; height?: number; live?: boolean }) {
  const path = useMemo(() => {
    if (points.length < 2) return null;
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.0009);
    const spanLng = Math.max(maxLng - minLng, 0.0009);
    const W = 320, H = height, pad = 22;
    const scale = Math.min((W - pad * 2) / spanLng, (H - pad * 2) / spanLat);
    const ox = (W - spanLng * scale) / 2;
    const oy = (H - spanLat * scale) / 2;
    const proj = (p: GeoPoint) => [ox + (p.lng - minLng) * scale, H - oy - (p.lat - minLat) * scale] as [number, number];
    const pts = points.map(proj);
    return { d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' '), start: pts[0], end: pts[pts.length - 1], W, H };
  }, [points, height]);

  return (
    <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(58,71,103,0.6)' }}>
      <svg viewBox={`0 0 320 ${height}`} width="100%" style={{ display: 'block', background: 'linear-gradient(160deg,#0E1526,#131C31)' }}>
        <defs>
          <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M 26 0 L 0 0 0 26" fill="none" stroke="rgba(58,71,103,0.35)" strokeWidth="1" />
          </pattern>
          <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="55%" stopColor="#A3E635" />
            <stop offset="100%" stopColor="#F472B6" />
          </linearGradient>
        </defs>
        <rect width="320" height={height} fill="url(#grid)" />
        {path ? (
          <>
            <path d={path.d} fill="none" stroke="rgba(163,230,53,0.2)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            <path d={path.d} fill="none" stroke="url(#routeGrad)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={path.start[0]} cy={path.start[1]} r="5" fill="#0B1020" stroke="#22D3EE" strokeWidth="2.6" />
            <circle cx={path.end[0]} cy={path.end[1]} r="6" fill="#A3E635" stroke="#0B1020" strokeWidth="2">
              {live && <animate attributeName="r" values="6;9;6" dur="1.6s" repeatCount="indefinite" />}
            </circle>
          </>
        ) : (
          <text x="160" y={height / 2} textAnchor="middle" fontSize="11" fill="#6C7B99" fontWeight="700">
            {live ? 'Acquiring GPS…' : 'No route recorded'}
          </text>
        )}
      </svg>
      {live && (
        <span className="badge cyan" style={{ position: 'absolute', top: 10, left: 10 }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: '#22D3EE', display: 'inline-block' }} /> live
        </span>
      )}
    </div>
  );
}

/* ============================ pace splits ============================ */

export function SplitBars({ splits }: { splits: { km: number; sec: number }[] }) {
  if (!splits.length) return null;
  const fastest = Math.min(...splits.map((s) => s.sec));
  const slowest = Math.max(...splits.map((s) => s.sec));
  return (
    <div className="stack" style={{ gap: 6 }}>
      {splits.map((s) => {
        const rel = 1 - (s.sec - fastest) / Math.max(slowest - fastest, 1);
        const w = 35 + rel * 65;
        const isFast = s.sec === fastest;
        return (
          <div key={s.km} className="row" style={{ gap: 8 }}>
            <span className="tiny mono mute" style={{ width: 34 }}>km {s.km}</span>
            <div style={{ flex: 1, height: 16, background: 'rgba(38,50,79,0.5)', borderRadius: 6, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${w}%`, height: '100%', borderRadius: 6,
                  background: isFast ? 'linear-gradient(90deg,#A3E635,#22D3EE)' : 'linear-gradient(90deg,#0E7490,#22D3EE)',
                }}
              />
            </div>
            <span className="tiny mono" style={{ width: 44, textAlign: 'right', color: isFast ? '#A3E635' : '#A7B4CE', fontWeight: 800 }}>
              {Math.floor(s.sec / 60)}:{String(s.sec % 60).padStart(2, '0')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
