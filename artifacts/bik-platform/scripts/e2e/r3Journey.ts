import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import type { QuestionDefinition } from '../../src/types/adaptiveDiagnostic';
import { universalQuestions } from '../../src/data/universalQuestions';
import { getSectorQuestions } from '../../src/data/sectorRegistry';
import { completeJourney } from './journey';
import { strong, weak, type Answer, type JourneyFixture } from './fixtures';
import { auditR3Copy, checkOffersGeometry, checkRingGeometry } from './r3Presentation';

function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function randomAnswers(base: JourneyFixture, deep: boolean, seed: number) {
  const random = randomFrom(seed);
  const questions: QuestionDefinition[] = [
    ...universalQuestions.map(q=>({...q,label:q.label??q.question})),
    ...getSectorQuestions(base.sector,base.subsector,deep),
  ];
  const answers: Record<string, Answer> = { ...base.answers };
  for (const q of questions) {
    if (q.id === 'u35') continue;
    const options = q.options?.map(o=>o.value);
    if (q.type === 'single_choice' && options?.length) {
      answers[q.id] = String(options[Math.floor(random()*options.length)]);
    } else if (q.type === 'multi_choice' && options?.length) {
      const first = Math.floor(random()*options.length);
      const second = (first+1+Math.floor(random()*Math.max(1,options.length-1)))%options.length;
      const pair = [String(options[first]),String(options[second])];
      answers[q.id] = new Set(pair).size > 1 && random() > .5 && !pair.includes('nothing') ? pair : [pair[0]];
    } else if (q.type === 'text') {
      answers[q.id] = 'يُراجع الاختبار تنظيم العمل. ويستعمل أرقاماً اصطناعية.';
    } else if (q.type === 'number' || q.type === 'slider') {
      const min = q.min ?? 0;
      const max = q.max ?? min+1000;
      const step = q.step ?? 1;
      answers[q.id]=min+step*Math.floor(random()*(Math.floor((max-min)/step)+1));
    }
  }
  return answers;
}

export async function runR3Journey(page: Page, origin: string, output: string, mobile: boolean) {
  const visited = new Set<string>();
  const seen = new Set<string>();
  const types = new Set<QuestionDefinition['type']>();
  const depth = 'deep';
  const profile = {...strong, answers: {...randomAnswers(strong,true,300), ...strong.answers}};
  const result = await completeJourney(page, origin, profile, {
    mode: mobile?'analysis':'crisis',
    depth,
    waves: mobile?['touch','untouched']:['mouse','keyboard'],
    reloadAndBack:true,
    seen,types,
    audit: async p => {
      visited.add(new URL(p.url()).pathname);
      await auditR3Copy(p);
      if (new URL(p.url()).pathname === '/processing') {
        const brand = p.locator('.r3-processing-brand img');
        await brand.waitFor();
        assert.equal(await p.locator('canvas').count(),0);
        assert.equal(await brand.getAttribute('src'),'/assets/brand/bik-royal-light.webp');
        const shown = await brand.evaluate(el=>el.getBoundingClientRect().width);
        assert.ok(mobile ? shown >= 120 && shown <= 160 : shown >= 160 && shown <= 200, String(shown));
        await p.waitForFunction(() => {
          const route = document.querySelector('.r3-processing-brand [role=progressbar]');
          return Number(route?.getAttribute('aria-valuenow')) >= 28;
        });
        assert.equal(await p.locator('.r3-processing-brand .r1-ring-arc').evaluate(el => getComputedStyle(el).transitionProperty),'none');
        await p.screenshot({path:join(output,mobile?'processing-color-390.png':'processing-color-1280.png')});
      }
    },
  });
  assert.ok(seen.has('u30'));
  for (const type of ['single_choice','multi_choice','slider','text'] as const) assert.ok(types.has(type), type);
  for (const path of ['/','/sector-select','/diagnostic-depth','/company-intake','/questionnaire','/review/1','/review/2','/review/3','/processing','/lead-gate','/report-transfer','/report']) {
    assert.ok(visited.has(path), path);
  }
  const reportRings = await checkRingGeometry(page, '[data-testid=results-six-axes] .r1-ring');
  await page.screenshot({path:join(output,mobile?'report-rings-color-390.png':'report-rings-color-1280.png')});
  const geometry = mobile ? await checkOffersGeometry(page,output) : [];
  return JSON.stringify({ ...result, visited:[...visited], types:[...types], u30:seen.has('u30'), reportRings, geometry });
}

export async function runR3Seed(page: Page, origin: string, seed: number) {
  const base = seed % 2 ? weak : strong;
  const depth = seed % 3 ? 'quick' : 'deep';
  const answers = randomAnswers(base, depth === 'deep', seed);
  const result = await completeJourney(page, origin, {...base, company: 'منشأة اختبار ' + seed, answers}, {
    depth, mode: seed % 2 ? 'analysis' : 'crisis',
  });
  return JSON.stringify({seed,depth,report:new URL(page.url()).pathname,...result});
}
