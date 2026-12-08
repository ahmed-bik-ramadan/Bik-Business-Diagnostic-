import React, { useEffect, useRef } from 'react';

export type RingTone = 'stable' | 'improve' | 'critical' | 'unknown' | 'brand';

const radius = 118;
const circumference = 2 * Math.PI * radius;
const offset = (value: number) => circumference * (1 - value / 100);

interface ScoreProps {
  value?: number;
  label: string;
  tone?: RingTone;
  size?: 'large' | 'medium';
  emptyText?: string;
}

export function ScoreRing({ value, label, tone = 'brand', size = 'medium', emptyText = 'بيانات غير كافية' }: ScoreProps) {
  const section = useRef<HTMLDivElement>(null);
  const arc = useRef<SVGCircleElement>(null);
  const count = useRef<HTMLElement>(null);

  useEffect(() => {
    if (value === undefined || !section.current || !arc.current || !count.current) return;
    const stroke = arc.current;
    const digits = count.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !('IntersectionObserver' in window)) return;
    let frame = 0;
    let start: number | undefined;
    const final = () => {
      cancelAnimationFrame(frame);
      stroke.setAttribute('stroke-dashoffset', String(offset(value)));
      digits.textContent = String(value);
    };
    function tick(now: number) {
      start ??= now;
      const progress = Math.min(1, (now - start) / 760);
      const shown = value * (1 - (1 - progress) ** 3);
      stroke.setAttribute('stroke-dashoffset', String(offset(shown)));
      digits.textContent = String(progress === 1 ? value : Math.round(shown));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!motion.matches) frame = requestAnimationFrame(tick);
    }, { threshold: .2 });
    observer.observe(section.current);
    motion.addEventListener('change', final);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', final);
      final();
    };
  }, [value]);

  return <div ref={section} className={`r1-ring r1-ring--${size}`} data-ring-tone={tone} role="img" aria-label={label}>
    <svg viewBox="0 0 340 340" aria-hidden="true" focusable="false">
      {value === undefined
        ? <circle className="r1-ring-empty" cx="170" cy="170" r={radius} strokeDasharray="4 6" />
        : <>
          <circle className="r1-ring-track" cx="170" cy="170" r={radius} />
          <circle className="r1-ring-arc" ref={arc} cx="170" cy="170" r={radius} transform="rotate(-90 170 170)"
            strokeDasharray={circumference} strokeDashoffset={offset(value)} />
          {[45, 70].map(mark => {
            const angle = (mark / 100 * 360 - 90) * Math.PI / 180;
            const x = Math.cos(angle), y = Math.sin(angle);
            return <g key={mark}>
              <line x1={170 + x * 140} x2={170 + x * 150} y1={170 + y * 140} y2={170 + y * 150} />
              {size === 'large' && <text x={170 + x * 158} y={174 + y * 158} textAnchor="middle" direction="ltr">{mark}</text>}
            </g>;
          })}
        </>}
    </svg>
    <span className="r1-ring-center" aria-hidden="true">
      {value === undefined ? emptyText : <><bdi dir="ltr" ref={count}>{value}</bdi><span>من 100</span></>}
    </span>
    {value !== undefined && <span className="sr-only">{value} من 100</span>}
  </div>;
}

export function ProgressRing({ value, label }: { value: number; label: string }) {
  return <div className="r1-ring r1-ring--progress" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
    <svg viewBox="0 0 340 340" aria-hidden="true" focusable="false">
      <circle className="r1-ring-track" cx="170" cy="170" r={radius} />
      <circle className="r1-ring-arc" cx="170" cy="170" r={radius} transform="rotate(-90 170 170)"
        strokeDasharray={circumference} strokeDashoffset={offset(value)} />
    </svg>
    <bdi className="r1-ring-center" dir="ltr" aria-hidden="true">{value}%</bdi>
  </div>;
}
