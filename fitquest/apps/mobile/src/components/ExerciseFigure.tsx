import { useEffect, useRef, useState } from 'react';
import { figureShapes, type Exercise, type Shape } from '@fitquest/core';

interface Props {
  exercise: Exercise;
  size?: number;
  playing?: boolean;
  /** seconds for a full there-and-back cycle */
  period?: number;
  accent?: string;
  highlight?: boolean;
  showGround?: boolean;
  className?: string;
  /** freeze at a specific phase (0..1) */
  phase?: number;
}

/**
 * Animated exercise illustration. Pure vector: sharp at any density,
 * no network, no image assets, ~0 kB added to the APK.
 */
export function ExerciseFigure({
  exercise,
  size = 200,
  playing = true,
  period = 2.4,
  accent,
  highlight = true,
  showGround = true,
  className,
  phase,
}: Props) {
  const [p, setP] = useState(phase ?? 0.25);
  const raf = useRef<number>(0);
  const start = useRef<number>(0);

  useEffect(() => {
    if (phase != null) {
      setP(phase);
      return;
    }
    if (!playing) return;
    let mounted = true;
    const tick = (t: number) => {
      if (!mounted) return;
      if (!start.current) start.current = t;
      const elapsed = (t - start.current) / 1000;
      setP((elapsed / period) % 1);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      mounted = false;
      cancelAnimationFrame(raf.current);
      start.current = 0;
    };
  }, [playing, period, phase, exercise.id]);

  const shapes = figureShapes(exercise, p, { accent, highlight, showGround });

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`${exercise.name} demonstration`}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <radialGradient id={`bg-${exercise.id}`} cx="50%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#1B2540" />
          <stop offset="100%" stopColor="#0E1526" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="18" fill={`url(#bg-${exercise.id})`} />
      {shapes.map((s, i) => (
        <Primitive key={i} s={s} />
      ))}
    </svg>
  );
}

function Primitive({ s }: { s: Shape }) {
  switch (s.kind) {
    case 'line':
      return (
        <line
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.color}
          strokeWidth={s.w}
          strokeLinecap="round"
          opacity={s.opacity}
        />
      );
    case 'circle':
      return (
        <circle cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} opacity={s.opacity} stroke={s.stroke} strokeWidth={s.w} />
      );
    case 'rect':
      return <rect x={s.x} y={s.y} width={s.w} height={Math.abs(s.h)} rx={s.rx} fill={s.fill} opacity={s.opacity} />;
    case 'path':
      return (
        <path
          d={s.d}
          fill={s.fill ?? 'none'}
          stroke={s.stroke}
          strokeWidth={s.w}
          strokeLinecap="round"
          opacity={s.opacity}
        />
      );
  }
}

export default ExerciseFigure;
