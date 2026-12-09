import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';
import type { Page } from 'playwright-core';
import { splitSentences } from '../../src/components/SentenceText';
import { contrastRatio } from './checks';
import { OFFER_PAYMENT_TERMS } from '../../src/copy/offerPayments';

export async function presentationFixture(index: string) {
  const stylesheet = index.match(/href="(\/assets\/[^"]+\.css)"/u)?.[1];
  assert.ok(stylesheet, 'Use the actual built stylesheet for geometric checks');
  const result = await build({
    bundle: true, write: false, format: 'esm', logLevel: 'error',
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WaveSlider} from './src/components/design/WaveSlider';
import {ScoreRing} from './src/components/design/ScoreRing';
function Fixture() {
 const [value, set] = useState(0);
 return <main className="r1-work py-8" dir="rtl" lang="ar">
 <h1 id="wave-label">نسبة الاختبار</h1>
 <WaveSlider min={0} max={100} step={1} value={value} unit="%" labelledBy="wave-label" onChange={set} />
 <div className="grid grid-cols-2 gap-4 bg-[var(--raised)]">
 {[0,25,33,44,45,69,70,100].map((score) => <ScoreRing key={score} label={String(score)} value={score}
 tone={score >= 70 ? 'stable' : score >= 45 ? 'improve' : 'critical'}/>)}
 </div>
 </main>;
}
createRoot(document.getElementById('test-root')).render(<Fixture/>);` },
  });
  return {
    script: result.outputFiles[0].text,
    html: `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="${stylesheet}"><div id="test-root"></div><script type="module" src="/__r3_presentation.js"></script></html>`,
  };
}

export async function auditR3Copy(page: Page) {
  const state = await page.evaluate(() => {
    const excluded = 'button,[role=button],h1,h2,h3,h4,h5,h6,summary,pre,code,[aria-hidden=true],[data-testid=questionnaire-dialect]';
    const text = document.body.innerText;
    const nodes = [...document.querySelectorAll<HTMLElement>('main p,main li,main dd,main label,main output,main div,main span,[role=dialog] p,[role=dialog] li,[role=dialog] span')]
      .filter(el => el.getClientRects().length && !el.closest(excluded) &&
        !el.querySelector('p,li,dd,label,output,div,.block') && !el.closest('details:not([open])'));
    return { text, lines: nodes.flatMap(el => el.innerText.split('\n').map(line => line.trim()).filter(Boolean)) };
  });
  assert.doesNotMatch(state.text, /(?:^|[^\p{L}])(?:لهجة|لهجتك|سعودي|مصري|كويتي|خليجي|فصحى|dialect)(?=$|[^\p{L}])/iu);
  for (const line of new Set(state.lines)) {
    if (/\.\s+[\u0600-\u06FFA-Za-z]/u.test(line)) {
      assert.equal(splitSentences(line).length, 1, `Unbroken paragraph at ${new URL(page.url()).pathname}: ${line}`);
    }
  }
}

export async function checkWaveGeometry(page: Page, origin: string, output: string) {
  const results: unknown[] = [];
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(origin + '/__r3_presentation');
    await page.evaluate(() => document.fonts.ready);
    for (const value of [0, 1, 20, 50, 80, 99, 100]) {
      await page.getByRole('slider').fill(String(value));
      await page.waitForFunction(expected => {
        return document.querySelector('.r1-wave input')?.getAttribute('aria-valuetext') === expected;
      }, `${value}%`);
      const delta = await page.evaluate(async () => {
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        const bubble = document.querySelector('.r1-wave-value')!;
        const needle = document.querySelector('.r1-wave-needle')!;
        const wave = document.querySelector('.r1-wave')!;
        const b = bubble.getBoundingClientRect();
        const n = needle.getBoundingClientRect();
        const w = wave.getBoundingClientRect();
        const center = n.left + n.width / 2;
        const min = w.left + 8 + b.width / 2;
        const max = w.right - 8 - b.width / 2;
        const expected = Math.max(min, Math.min(max, center));
        return {
          clamped: expected !== center, needle: center, bubble: b.left + b.width / 2,
          left: b.left - w.left, right: w.right - b.right, error: Math.abs(b.left + b.width / 2 - expected),
          frameWidth: w.width, markFromRight: w.right - center,
        };
      });
      assert.ok(delta.left >= 7.98 && delta.right >= 7.98, JSON.stringify({ width, value, ...delta }));
      assert.ok(delta.error <= 1, JSON.stringify({ width, value, ...delta }));
      const physicalAnchor = Math.max(10, Math.min(delta.frameWidth - 10, delta.frameWidth * value / 100));
      assert.ok(Math.abs(delta.markFromRight - physicalAnchor) <= 1, JSON.stringify({ width, value, ...delta }));
      results.push({ width, value, ...delta });
      if (value === 80) await page.screenshot({path:join(output, `wave-${width}-80.png`)});
    }
  }
  return JSON.stringify(results);
}

export async function checkRingGeometry(page: Page, selector: string, fixture = false) {
  await page.locator(selector).first().waitFor();
  const rings = await page.locator(selector).evaluateAll(nodes => nodes.map(node => {
    const svg = node.querySelector('svg')!;
    const track = svg.querySelector('.r1-ring-track');
    const arc = svg.querySelector('.r1-ring-arc');
    return {
      label: node.getAttribute('aria-label'),
      markerCount: svg.querySelectorAll('line').length,
      track: track && getComputedStyle(track).stroke,
      trackWeight: track && parseFloat(getComputedStyle(track).strokeWidth),
      arc: arc && getComputedStyle(arc).stroke,
      arcWeight: arc && parseFloat(getComputedStyle(arc).strokeWidth),
      transform: arc?.getAttribute('transform'),
      linecap: arc && getComputedStyle(arc).strokeLinecap,
      raised: getComputedStyle(node).getPropertyValue('--raised').trim(),
      border: getComputedStyle(node).getPropertyValue('--border').trim(),
    };
  }));
  if (fixture) assert.deepEqual(rings.map(r => Number(r.label)), [0,25,33,44,45,69,70,100]);
  assert.notEqual(rings.length, 0, 'Expected rendered score rings');
  for (const ring of rings) {
    assert.equal(ring.markerCount, 0);
    const isZero = fixture ? ring.label === '0' : /(^|[^0-9])0 من 100/u.test(ring.label ?? '');
    if (isZero) { assert.ok(ring.track, JSON.stringify(ring)); assert.equal(ring.arc, null); }
    if (ring.arc) {
      assert.equal(ring.transform, 'rotate(-90 170 170)');
      assert.equal(ring.linecap, 'butt');
      assert.ok(Math.abs(ring.trackWeight! / ring.arcWeight! - .4) < .01, JSON.stringify(ring));
      const rgb = (hex: string) => 'rgb(' + [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ') + ')';
      assert.ok(contrastRatio(ring.arc, rgb(ring.raised)) >= 3, JSON.stringify(ring));
      assert.equal(ring.track, rgb(ring.border));
    }
  }
  return rings;
}

export async function checkOffersGeometry(page: Page, output: string) {
  const facts: unknown[] = [];
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const cards = page.locator('.r3-offer-grid [data-offer]');
    await page.evaluate(() => document.fonts.ready);
    const boxes = await cards.evaluateAll(elements => elements.map(card => {
      const box = card.getBoundingClientRect();
      const trigger = card.querySelector('button')!.getBoundingClientRect();
      return { height: box.height, width: box.width, bottomSpace: box.bottom-trigger.bottom };
    }));
    assert.equal(boxes.length, 3);
    for (const k of ['height','width','bottomSpace'] as const) {
      assert.ok(Math.max(...boxes.map(box => box[k])) - Math.min(...boxes.map(box => box[k])) <= 1, JSON.stringify({width,k,boxes}));
    }
    assert.deepEqual(await cards.getByTestId('offer-payment-terms').allTextContents(),
      [OFFER_PAYMENT_TERMS.executiveProject, OFFER_PAYMENT_TERMS.monthlyRetainer, OFFER_PAYMENT_TERMS.focusedWeek]);
    assert.equal(await cards.getByTestId('offer-reason').count(), 0);
    await cards.first().scrollIntoViewIfNeeded();
    await page.screenshot({path:join(output, `offers-grid-${width}.png`)});

    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(() => {
      document.documentElement.removeAttribute('data-offer-animation-ended');
      document.addEventListener('animationend', event => {
        if ((event.target as Element).matches('[role=dialog]')) document.documentElement.setAttribute('data-offer-animation-ended', 'true');
      }, {once: true});
    });
    await cards.first().getByRole('button').click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await page.waitForFunction(() => document.documentElement.getAttribute('data-offer-animation-ended') === 'true');
    const stacking = await dialog.evaluate(el => {
      const {x,y,width,height} = el.getBoundingClientRect();
      const backdrop = document.querySelector('[data-testid=offer-dialog-backdrop]')!;
      const hit = document.elementFromPoint(x+width/2,y+height/2);
      return { content: Number(getComputedStyle(el).zIndex), backdrop: Number(getComputedStyle(backdrop).zIndex), hit: el.contains(hit) };
    });
    assert.ok(stacking.content > stacking.backdrop && stacking.hit);
    await auditR3Copy(page);
    await page.screenshot({path:join(output, `offers-dialog-${width}.png`)});
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await page.emulateMedia({reducedMotion:'reduce'});
    facts.push({width,boxes,stacking,animationEnd:true});
  }
  return facts;
}

export async function captureRingFixtures(page: Page, origin: string, output: string) {
  await page.setViewportSize({width:390,height:844});
  await page.goto(origin + '/__r3_presentation');
  const rings = await checkRingGeometry(page, '.r1-ring[role=img]', true);
  const images = join(output, 'grayscale-tests');
  await mkdir(images, {recursive: true});
  await page.screenshot({path:join(output,'rings-color.png'),fullPage:true});
  await page.addStyleTag({content:'html { filter: grayscale(1); }'});
  await page.screenshot({path:join(images,'grayscale-test-rings.png'),fullPage:true});
  return JSON.stringify(rings);
}
