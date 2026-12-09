import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProgressRing, ScoreRing } from '../src/components/design/ScoreRing';
import { WaveSlider } from '../src/components/design/WaveSlider';

for (const value of [0, 25, 33, 44, 45, 69, 70, 100]) {
  const ring = renderToStaticMarkup(React.createElement(ScoreRing, {
    value, label: `محور اختبار: ${value} من 100`, tone: 'critical',
  }));
  assert.match(ring, new RegExp(`<bdi dir="ltr">${value}</bdi>`));
  assert.match(ring, /data-ring-tone="critical"/, 'Display does not infer status from the value');
  assert.match(ring, /class="r1-ring-track"/);
  if (value === 0) assert.doesNotMatch(ring, /class="r1-ring-arc"/);
  else assert.match(ring, /class="r1-ring-arc"/);
  assert.doesNotMatch(ring, /<line\b/);
}
const gap = renderToStaticMarkup(React.createElement(ScoreRing, { label: 'بيانات غير كافية', tone: 'unknown' }));
assert.match(gap, /stroke-dasharray="4 6"/);
assert.doesNotMatch(gap, /class="r1-ring-arc"|<bdi/);
const progress = renderToStaticMarkup(React.createElement(ProgressRing, { value: 40, label: 'الخطوة 2 من 5' }));
assert.match(progress, /role="progressbar"[^>]*aria-valuenow="40"/);
const wave = renderToStaticMarkup(React.createElement(WaveSlider, {
  min: 0, max: 60, step: 5, value: 25, unit: '%', labelledBy: 'question', onChange: () => undefined,
}));
assert.match(wave, /type="range"[^>]*min="0"[^>]*max="60"[^>]*step="5"/);
assert.match(wave, /aria-labelledby="question"[^>]*aria-valuetext="25%"/);
console.log('R1 COMPONENTS: PASS (eight supplied scores, empty ring, progress and native range contracts)');
