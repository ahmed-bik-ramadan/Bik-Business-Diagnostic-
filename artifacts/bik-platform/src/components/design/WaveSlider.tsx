import React, { memo, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';

interface Props {
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
  labelledBy: string;
  id?: string;
  onChange: (value: number) => void;
}

const Bars = memo(function Bars({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => {
    const distance = (index - (count - 1) / 2) * 16 / count;
    const height = Math.max(12.5, 100 * Math.exp(-.12 * distance ** 2) * (.7 + .3 * Math.sin(index * 1.3 + .5)));
    return <span key={index} style={{ blockSize: `${height}%` }} />;
  });
});

export function WaveSlider({ min, max, step, value, unit = '', labelledBy, id, onChange }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLElement>(null);
  const [bounds, setBounds] = useState({ width: 0, radius: 0 });
  const shown = unit === '%' ? `${value}%` : [value, unit].filter(part => part !== '').join(' ');
  useLayoutEffect(() => {
    const frame = root.current;
    const label = bubble.current;
    if (!frame || !label) return;
    const measure = () => {
      const width = frame.getBoundingClientRect().width;
      const radius = label.getBoundingClientRect().width / 2;
      setBounds(previous => previous.width === width && previous.radius === radius ? previous : { width, radius });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(label);
    return () => observer.disconnect();
  }, [shown]);
  const fraction = max > min ? (value - min) / (max - min) : 0;
  const anchor = Math.max(10, Math.min(bounds.width - 10, fraction * bounds.width));
  const safeInset = bounds.radius + 8;
  const bubbleAnchor = Math.max(safeInset, Math.min(bounds.width - safeInset, anchor));
  const count = Math.max(8, Math.floor(bounds.width / 10));

  const pageStep = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
    event.preventDefault();
    const direction = event.key === 'PageUp' ? 1 : -1;
    onChange(Math.max(min, Math.min(max, value + direction * step * 10)));
  };

  return <div className="r1-wave" ref={root} dir="rtl" style={{ '--wave-pos': `${fraction * 100}%` } as CSSProperties}>
    <input id={id} type="range" min={min} max={max} step={step} value={value} dir="rtl"
      aria-labelledby={labelledBy} aria-valuetext={shown} onKeyDown={pageStep}
      onChange={event => onChange(parseInt(event.target.value, 10))} />
    <div className="r1-wave-visual" aria-hidden="true">
      <div className="r1-wave-track"><Bars count={count} /></div>
      <div className="r1-wave-track r1-wave-filled"><Bars count={count} /></div>
      <span className="r1-wave-needle" style={{ right: anchor }} />
      <bdi className="r1-wave-value" dir="ltr" ref={bubble} style={{ right: bubbleAnchor }}>
        {value}{unit && <span>{unit === '%' ? unit : ` ${unit}`}</span>}
      </bdi>
    </div>
  </div>;
}
