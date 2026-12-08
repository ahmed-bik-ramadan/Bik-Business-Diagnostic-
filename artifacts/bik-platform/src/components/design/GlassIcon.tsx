import React, { useId } from 'react';

const paths = {
  stable: 'M5 12l4 4 10-9',
  improve: 'M12 8v5m0 3v.5',
  critical: 'M12 7v6m0 3v.5',
  unknown: 'M8 12h8',
  identity: 'M5 18V9l7-4 7 4v9H5zm4 0v-6h6v6',
  finance: 'M6 17V9m6 8V6m6 11v-5M4 19h16',
  sales: 'M6 16l4-5 3 2 5-6m-4 0h4v4',
  operations: 'M5 7h14M5 12h14M5 17h14M9 5v4m6 1v4m-6 1v4',
  market: 'M12 5v14m-7-7h14m-4-3 3 3-3 3m-6-6-3 3 3 3',
  growth: 'M7 17l5-10 5 10m-7-4h4',
  check: 'M5 12l4 4 10-9',
  warning: 'M12 8v5m0 3v.5',
  info: 'M12 11v6m0-10v.5',
  lock: 'M8 11V8a4 4 0 0 1 8 0v3m-9 0h10v7H7z',
} as const;

export const axisIcons = ['identity', 'finance', 'sales', 'operations', 'market', 'growth'] as const;
export type GlassSymbol = keyof typeof paths;

export function GlassIcon({ symbol, label }: { symbol: GlassSymbol; label?: string }) {
  const id = useId();
  const status = ['stable', 'improve', 'critical', 'unknown'].includes(symbol);
  const outline = symbol === 'improve' ? 'M12 2 23 21H1z' : symbol === 'critical' ? 'M12 1 23 12 12 23 1 12z' : undefined;
  const fill = `url(#${id}-base)`;
  return <svg viewBox="0 0 24 24" className="r1-glass" data-glass={symbol}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
    <defs>
      <linearGradient id={`${id}-base`} x2="1" y2="1">
        <stop stopColor="var(--icon-top)" />
        <stop offset="1" stopColor="var(--icon-color)" />
      </linearGradient>
      <radialGradient id={`${id}-sheen`} cx=".28" cy=".16" r=".82">
        <stop stopColor="var(--glass-sheen)" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
    </defs>
    {outline
      ? <><path d={outline} fill={fill} /><path d={outline} fill={`url(#${id}-sheen)`} stroke="var(--glass-edge)" /></>
      : <><rect x="1" y="1" width="22" height="22" rx={symbol === 'stable' ? 11 : 4} fill={symbol === 'unknown' ? 'none' : fill}
        stroke={symbol === 'unknown' ? 'var(--icon-color)' : 'var(--glass-edge)'} strokeDasharray={symbol === 'unknown' ? '2 2' : undefined} />
        {symbol !== 'unknown' && <rect x="2" y="2" width="20" height="20" rx={symbol === 'stable' ? 10 : 3} fill={`url(#${id}-sheen)`} />}</>}
    <path d={paths[symbol]} stroke={status && symbol === 'unknown' ? 'var(--icon-color)' : 'var(--on-glass)'} fill="none"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
