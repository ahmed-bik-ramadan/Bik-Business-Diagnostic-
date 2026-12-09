import assert from 'node:assert/strict';
import type { Locator, Page } from 'playwright-core';
import { universalQuestions } from '../../src/data/universalQuestions';
import { intakeCopy } from '../../src/copy/intakeCopy';
import { currencyForCountry, type ValueCurrency } from '../../src/services/valueModule/currency';
import { getSectorQuestions } from '../../src/data/sectorRegistry';
import adminDivisions from '../../src/data/adminDivisions.json';
import type { QuestionDefinition } from '../../src/types/adaptiveDiagnostic';
import { normalizedOmanPhone, omanPhone, visitorName, type Answer, type JourneyFixture } from './fixtures';

const questionCard = '.questionnaire-card';
const storeKey = 'bik-diagnostic-storage';

function button(scope: Page | Locator, name: string) {
  return scope.getByRole('button', { name, exact: true });
}

interface IntakeTestOptions {
  legacyCurrency?: ValueCurrency;
  expectedWhy?: string;
  mode?: 'analysis' | 'crisis';
  depth?: 'quick' | 'deep';
  audit?: (page: Page) => Promise<void>;
}

export async function startIntake(page: Page, origin: string, fixture: JourneyFixture, options: IntakeTestOptions = {}) {
  await page.goto(origin + '/');
  await options.audit?.(page);
  await page.getByTestId(options.mode === 'crisis' ? 'start-crisis' : 'start-analysis').click();
  await page.waitForURL('**/sector-select');
  await page.getByRole('textbox').fill(fixture.subsector);
  await options.audit?.(page);
  await page.getByRole('button').filter({
    has: page.getByText(fixture.subsector, { exact: true }),
  }).click();
  const depth = button(page, options.depth === 'deep' ? 'ابدأ التشخيص المالي العميق' : 'ابدأ التشخيص السريع');
  await depth.waitFor();
  await options.audit?.(page);
  await depth.click();
  await page.waitForURL('**/company-intake');

  const identity = page.locator('section').first();
  const fields = identity.getByRole('textbox');
  await fields.nth(2).waitFor();
  assert.equal(await fields.count(), 3, 'Intake has name, company and city fields');
  await fields.nth(0).fill(visitorName);
  await fields.nth(1).fill(fixture.company);
  await identity.locator('#intake-country').selectOption(fixture.country);
  const city = identity.locator('#intake-city');
  if (Object.hasOwn(adminDivisions, fixture.country)) await city.selectOption(fixture.city);
  else await city.fill(fixture.city);
  assert.equal(await city.inputValue(), fixture.city);

  if (options.expectedWhy) {
    const history = page.locator('section').nth(1);
    const why = history.getByText(options.expectedWhy, { exact: true });
    await why.waitFor();
    assert.equal(await why.textContent(), options.expectedWhy, 'Section 2 renders the expected locale');
  }

  const copy = intakeCopy('fusha');
  const groupLabels = {
    'finance.breakEvenChoice': copy.text('finance.breakEven'),
    'finance.debtChoice': copy.text('finance.hasDebt'),
  } as Record<string, string>;
  for (const key of fixture.intake) {
    const group = groupLabels[key.slice(0, key.lastIndexOf('.'))];
    const scope = group ? page.locator('label').filter({ hasText: group }).locator('..') : page;
    await button(scope, copy.option(key).label).click();
  }
  if (options.legacyCurrency) {
    await page.evaluate(currency => {
      sessionStorage.setItem('bik_universal_answers', JSON.stringify({ u35: currency }));
    }, options.legacyCurrency);
  }
  await options.audit?.(page);
  await button(page, copy.text('form.submit')).click();
  await page.waitForURL('**/questionnaire');
  await page.locator(questionCard).getByRole('heading', { level: 1 }).waitFor();
}

async function selectOption(card: Locator, question: QuestionDefinition, value: string) {
  const option = question.options?.find(entry => entry.value === value);
  assert.ok(option, `Missing option ${value} for ${question.id}`);
  await button(card, option.label).click();
}

async function answerQuestion(card: Locator, question: QuestionDefinition, answer: Answer) {
  switch (question.type) {
    case 'single_choice':
      assert.equal(typeof answer, 'string', question.id);
      await selectOption(card, question, answer as string);
      return;
    case 'multi_choice':
      assert.ok(Array.isArray(answer) && answer.length > 0, question.id);
      for (const choice of answer) await selectOption(card, question, choice);
      break;
    case 'slider': {
      assert.equal(typeof answer, 'number', question.id);
      const range = card.getByRole('slider');
      await range.fill(String(answer));
      assert.equal(await range.inputValue(), String(answer), question.id);
      break;
    }
    case 'number':
      assert.equal(typeof answer, 'number', question.id);
      await card.getByRole('spinbutton').fill(String(answer));
      await button(card, 'تأكيد الرقم والمتابعة').click();
      return;
    case 'text':
      assert.equal(typeof answer, 'string', question.id);
      await card.getByRole('textbox').fill(answer as string);
      break;
    default:
      throw new Error(`Unexpected question type ${question.type} for ${question.id}`);
  }
  await button(card, 'متابعة').click();
}

type WaveMode = 'mouse' | 'touch' | 'keyboard' | 'untouched';

interface JourneyOptions extends IntakeTestOptions {
  waves?: WaveMode[];
  reloadAndBack?: boolean;
  seen?: Set<string>;
  types?: Set<QuestionDefinition['type']>;
}

async function answerWave(page: Page, card: Locator, mode: WaveMode) {
  const range = card.getByRole('slider');
  await range.scrollIntoViewIfNeeded();
  const before = await range.inputValue();
  if (mode === 'keyboard') await range.press('End');
  if (mode === 'mouse' || mode === 'touch') {
    const box = await range.boundingBox();
    assert.ok(box);
    const start = { x: box.x + box.width * 0.8, y: box.y + box.height / 2 };
    const end = { x: box.x + box.width * 0.3, y: start.y };
    if (mode === 'mouse') {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 8 });
      await page.mouse.up();
    } else {
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    }
  }
  const value = await range.inputValue();
  if (mode === 'untouched') assert.equal(value, before);
  else assert.notEqual(value, before, `Wave must respond to ${mode}`);
  const go = button(card, 'متابعة');
  assert.equal(await go.isEnabled(), true, `Continue with ${mode}`);
  await go.click();
  return Number(value);
}

export async function answerQuestionnaire(page: Page, fixture: JourneyFixture, stopAt?: string, options: JourneyOptions = {}) {
  const originals = [
    ...universalQuestions.map(question => ({ ...question, label: question.label ?? question.question })),
    ...getSectorQuestions(fixture.sector, fixture.subsector, options.depth === 'deep'),
  ];
  const catalog = originals;
  const submitted: Record<string, Answer> = {};
  const waves = [...(options.waves ?? [])];
  let revisited = false;
  const normalize = (title: string) => title.trim().replace(/\s+/gu, ' ');
  const answered = new Set<string>();
  const card = page.locator(questionCard);
  while (new URL(page.url()).pathname === '/questionnaire') {
    const heading = normalize(await card.getByRole('heading', { level: 1 }).innerText());
    const matches = catalog.filter(question => normalize(question.question ?? '') === heading);
    assert.equal(matches.length, 1, `Expected one question for: ${heading}`);
    const question = matches[0];
    await options.audit?.(page);
    options.seen?.add(question.id);
    options.types?.add(question.type);
    if (question.id === stopAt) return answered.size;
    assert.notEqual(question.id, 'u35', 'Automatic currency is excluded from the questionnaire');
    assert.ok(!answered.has(question.id), `Question ${question.id} repeated`);
    assert.ok(Object.hasOwn(fixture.answers, question.id), `Missing scripted answer for ${question.id}`);
    const waveMode = question.type === 'slider' ? waves.shift() : undefined;
    if (waveMode) submitted[question.id] = await answerWave(page, card, waveMode);
    else {
      submitted[question.id] = fixture.answers[question.id];
      await answerQuestion(card, question, submitted[question.id]);
    }
    answered.add(question.id);

    await page.waitForFunction(({ selector, previous }) => {
      if (location.pathname !== '/questionnaire') return true;
      const title = document.querySelector(selector + ' h1')?.textContent?.trim().replace(/\s+/gu, ' ');
      return Boolean(title && title !== previous);
    }, { selector: questionCard, previous: heading });

    if (options.reloadAndBack && !revisited) {
      revisited = true;
      const next = normalize(await card.getByRole('heading', { level: 1 }).innerText());
      const prior = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)!).state.universalAnswers, storeKey);
      await page.reload();
      await card.getByRole('heading', { name: next, exact: true }).waitFor();
      await page.evaluate(() => history.back());
      await card.getByRole('heading', { name: heading, exact: true }).waitFor();
      await page.evaluate(stale => sessionStorage.setItem('bik_universal_answers', JSON.stringify(stale)), prior);
      await page.reload();
      await card.getByRole('heading', { name: heading, exact: true }).waitFor();
      const canonical = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)!).state.universalAnswers, storeKey);
      assert.equal(canonical[question.id], undefined, 'An older recovery copy cannot undo browser Back');
      answered.delete(question.id);
    }
  }
  assert.deepEqual(waves, [], 'Every requested real input method reached Continue');
  assert.equal(stopAt, undefined, `Reached review without showing ${stopAt}`);
  await page.waitForURL('**/review/1');
  const { questionHistory: history, universalAnswers, intakeAnswers } = await page.evaluate(key => {
    const saved = sessionStorage.getItem(key);
    if (!saved) throw new Error('Questionnaire did not save a tab session');
    return JSON.parse(saved).state as {
      questionHistory: { questionId: string; status: string; answerValue: Answer; questionText: string; answerText: string }[];
      universalAnswers: Record<string, Answer>;
      intakeAnswers: { city: string };
    };
  }, storeKey);
  assert.equal(universalAnswers.u35, currencyForCountry(fixture.country));
  assert.equal(intakeAnswers.city, fixture.city, 'The chosen location is stored verbatim under city');
  assert.ok(answered.size >= 28, 'The quick diagnostic completed with its full required minimum');
  assert.deepEqual(history.filter(entry => entry.status !== 'answered'), []);
  assert.deepEqual(history.map(entry => entry.questionId).sort(), [...answered].sort());
  for (const entry of history) {
    assert.deepEqual(entry.answerValue, submitted[entry.questionId], entry.questionId);
    const canonical = originals.find(question => question.id === entry.questionId);
    assert.ok(canonical);
    assert.equal(entry.questionText, canonical.question, `${entry.questionId}: saved question uses the original wording`);
    const option = canonical.options?.find(option => option.value === entry.answerValue);
    if (option) assert.equal(entry.answerText, option.label, `${entry.questionId}: saved answer uses the original label`);
    if (Array.isArray(entry.answerValue)) {
      const labels = entry.answerValue.map(value => canonical.options?.find(option => option.value === value)?.label);
      assert.equal(entry.answerText, labels.join('، '), `${entry.questionId}: saved answers use the original labels`);
    }
  }
  return answered.size;
}

interface ProcessingMonitor {
  started?: number;
  exited?: number;
  polls: number;
  sawError: boolean;
  stop: () => void;
}

declare global {
  interface Window {
    bikProcessingMonitor?: ProcessingMonitor;
  }
}

async function confirmReviewsAndWatchProcessing(page: Page, audit?: JourneyOptions['audit']) {
  for (const step of [1, 2]) {
    await page.waitForURL('**/review/' + step);
    if (step === 1) await page.getByRole('progressbar').and(page.locator('[aria-valuenow="100"]')).waitFor();
    await audit?.(page);
    await page.getByTestId('review-yes').click();
  }
  await page.waitForURL('**/review/3');
  await audit?.(page);

  await page.evaluate(() => {
    const errorSelector = '[data-testid="processing-error"]';
    const monitor: ProcessingMonitor & { sample(): void } = {
      polls: 0,
      sawError: false,
      sample() {
        if (document.querySelector(errorSelector)) this.sawError = true;
        if (location.pathname === '/processing') {
          if (document.querySelector('#processing-title')) this.started ??= performance.now();
        } else if (this.started !== undefined) {
          this.exited ??= performance.now();
        }
      },
      stop() {
        observer.disconnect();
        clearInterval(interval);
      },
    };
    // Poll throughout processing. Also catch a card inserted and removed between two ticks.
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && (node.matches(errorSelector) || node.querySelector(errorSelector))) {
            monitor.sawError = true;
          }
        }
      }
      monitor.sample();
    });
    const interval = window.setInterval(() => {
      if (location.pathname === '/processing') monitor.polls++;
      monitor.sample();
    }, 100);
    window.bikProcessingMonitor = monitor;
    observer.observe(document.body, { childList: true, subtree: true });
  });

  await page.getByTestId('review-yes').click();
  await page.locator('#processing-title').waitFor();
  await audit?.(page);
  await page.waitForFunction(() => {
    const monitor = window.bikProcessingMonitor;
    return monitor?.sawError || monitor?.exited !== undefined;
  }, null, { polling: 100, timeout: 20000 });

  const { elapsed, sawError, polls } = await page.evaluate(() => {
    const monitor = window.bikProcessingMonitor!;
    monitor.stop();
    delete window.bikProcessingMonitor;
    return {
      elapsed: (monitor.exited ?? 0) - (monitor.started ?? 0),
      sawError: monitor.sawError,
      polls: monitor.polls,
    };
  });
  assert.equal(sawError, false, 'Processing rendered its error card');
  assert.ok(polls > 0, 'Processing was polled');
  assert.ok(elapsed >= 6000, `Processing only displayed for ${elapsed.toFixed(0)} ms`);
  await page.waitForURL('**/lead-gate');
  return Math.round(elapsed);
}

async function useLeadGate(page: Page, origin: string, company: string, audit?: JourneyOptions['audit']) {
  const gate = page.locator('main form');
  await gate.waitFor();
  await audit?.(page);
  assert.equal(await gate.getByRole('textbox', { name: 'اسم الشركة أو النشاط' }).inputValue(), company);

  for (const [path, title] of [['/privacy', 'سياسة الخصوصية'], ['/terms', 'الشروط']]) {
    const link = gate.getByRole('link', { name: title, exact: true });
    assert.equal(await link.getAttribute('href'), path);
    assert.equal(await link.getAttribute('target'), '_blank');
    const [tab] = await Promise.all([page.waitForEvent('popup'), link.click()]);
    await tab.waitForURL(origin + path);
    await tab.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor();
    await tab.waitForLoadState('load');
    await audit?.(tab);
    await tab.close();
    assert.equal(new URL(page.url()).pathname, '/lead-gate');
  }

  const phone = gate.getByRole('textbox', { name: 'رقم الهاتف' });
  const submit = button(gate, 'متابعة إلى تجهيز التقرير');
  await gate.getByRole('combobox', { name: 'رمز الدولة' }).selectOption('+968');
  await gate.getByRole('checkbox').check();
  await phone.fill('123');
  await submit.click();
  const error = gate.getByRole('alert');
  await error.waitFor();
  assert.equal(await error.innerText(), 'أدخل رقم واتساب صحيحاً من 7 إلى 15 رقماً.');
  assert.equal(new URL(page.url()).pathname, '/lead-gate');

  await phone.fill(omanPhone);
  await submit.click();
  await page.waitForURL('**/report-transfer');
  const accepted = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)!).state.whatsapp, storeKey);
  assert.equal(accepted, normalizedOmanPhone);
}

async function completeTransfer(page: Page, audit?: JourneyOptions['audit']) {
  const openWhatsApp = page.getByTestId('open-whatsapp');
  const acknowledge = page.getByTestId('acknowledge-part');
  const parts = page.getByRole('list', { name: 'حالة كل جزء' }).getByRole('listitem');
  await parts.first().waitFor();
  await audit?.(page);
  const count = await parts.count();
  for (let index = 0; index < count; index++) {
    const [tab] = await Promise.all([page.waitForEvent('popup'), openWhatsApp.click()]);
    await tab.waitForLoadState('load');
    assert.equal(new URL(tab.url()).origin, 'https://wa.me');
    await tab.close();
    await acknowledge.click();
  }
  await page.getByTestId('open-full-analysis').click();
  await page.waitForURL('**/report');
  await page.getByTestId('consultant-cta').waitFor();
}

export async function completeJourney(page: Page, origin: string, fixture: JourneyFixture, options: JourneyOptions = {}) {
  await startIntake(page, origin, fixture, options);
  const answers = await answerQuestionnaire(page, fixture, undefined, options);
  const processingMs = await confirmReviewsAndWatchProcessing(page, options.audit);
  await useLeadGate(page, origin, fixture.company, options.audit);
  await completeTransfer(page, options.audit);
  await options.audit?.(page);
  const reportTitle = page.getByRole('heading', { level: 1 });
  assert.ok((await reportTitle.innerText()).includes(fixture.company), 'The generated report names the test company');
  return { answers, processingMs };
}

export async function completeDialectPreview(page: Page, origin: string, fixture: JourneyFixture, firstQuestion: string, expectedWhy?: string) {
  const legacyCurrency = fixture.country === 'السعودية' ? 'EGP' : undefined;
  await startIntake(page, origin, fixture, { legacyCurrency, expectedWhy });
  const card = page.locator(questionCard);
  assert.equal(await card.getByRole('heading', { level: 1 }).textContent(), firstQuestion);
  assert.equal(await card.getByText('السؤال 1', { exact: true }).count(), 1);
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '0');
  const answers = await answerQuestionnaire(page, fixture);
  await confirmReviewsAndWatchProcessing(page);
  await page.getByTestId('locked-preview').waitFor();
  await checkStorage(page, fixture.company);
  return `country=${fixture.country} answers=${answers} preview=/lead-gate`;
}

export async function checkSectorDialect(page: Page, origin: string, fixture: JourneyFixture) {
  const original = getSectorQuestions(fixture.sector, fixture.subsector).find(question => question.id === 'h01');
  assert.ok(original);
  const sectorChunk = /\/assets\/saudi_sectors-[^/]+\.js$/u;
  let requests = 0;
  page.on('request', request => {
    if (sectorChunk.test(new URL(request.url()).pathname)) requests++;
  });
  await startIntake(page, origin, fixture);
  await answerQuestionnaire(page, fixture, 'h01');
  const card = page.locator(questionCard);
  assert.equal(await card.getByRole('heading', { level: 1 }).textContent(), original.question);
  assert.equal(await card.getByText('%', { exact: true }).count(), 1, 'The slider keeps its original unit');
  assert.equal(await page.getByTestId('questionnaire-dialect').count(), 0);
  await page.waitForLoadState('networkidle');
  assert.equal(requests, 0, 'The archived localized sector chunk is not requested by the standard Arabic UI');
  return `country=${fixture.country} h01=canonical sectorChunkRequests=${requests}`;
}

export async function checkAdminDivisions(page: Page, origin: string) {
  await page.goto(origin + '/company-intake');
  const country = page.locator('#intake-country');
  const city = page.locator('#intake-city');
  const label = page.locator('label[for="intake-city"]');
  await country.waitFor();
  assert.equal(await city.evaluate(element => element.tagName), 'INPUT');

  for (const [name, division] of Object.entries(adminDivisions)) {
    await country.selectOption(name);
    assert.equal(await city.inputValue(), '', name + ': changing country clears the preceding location');
    assert.equal((await label.textContent())?.replace(/\s*\*$/u, ''), division.label);
    const options = city.locator('option');
    assert.equal(await options.first().textContent(), 'اختر…');
    assert.deepEqual(await options.evaluateAll(elements => elements.map(element => (element as HTMLOptionElement).value)),
      ['', ...division.items], name + ': option count, order and values');
    const visibleOptions = (await options.allTextContents()).slice(1);
    assert.deepEqual(visibleOptions, division.items, name + ': exact labels');
    await city.selectOption(division.items[0]);
    if (name === 'العراق') assert.equal(visibleOptions.length, 19);
    if (name === 'الجزائر') {
      assert.equal(visibleOptions.length, 69);
      await city.press('End');
      assert.equal(await city.inputValue(), division.items.at(-1), 'The final wilaya is reachable with the keyboard');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'The native select fits the viewport');
    }
  }

  for (const name of ['أخرى', 'تونس', 'ليبيا', '']) {
    await country.selectOption(name);
    assert.equal(await city.evaluate(element => element.tagName), 'INPUT', name);
    assert.equal(await city.inputValue(), '', name);
    assert.equal((await label.textContent())?.replace(/\s*\*$/u, ''), 'المدينة');
    await city.fill('مدينة الاختبار');
  }

  for (const [oldCountry, oldCity] of [['مصر', 'القاهرة'], ['السعودية', 'الرياض']]) {
    await page.evaluate(({ key, country, city }) => {
      sessionStorage.setItem(key, JSON.stringify({ state: { intakeAnswers: { country, city } }, version: 0 }));
    }, { key: storeKey, country: oldCountry, city: oldCity });
    await page.reload();
    await country.waitFor();
    assert.equal(await country.inputValue(), oldCountry);
    assert.equal(await city.inputValue(), oldCity);
    assert.equal(await city.locator('option:checked').textContent(), oldCity);
    assert.equal(await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)!).state.intakeAnswers.city, storeKey), oldCity);
  }
  await country.selectOption('مصر');
  assert.equal(await city.inputValue(), '', 'An explicit country change also clears a legacy value');
  return '12 lists in order, Iraq=19, Algeria=69 through the last option, Tunisia free text, clearing and legacy restore';
}

export async function checkStorage(page: Page, company: string) {
  const storage = await page.evaluate(() => ({
    local: Object.entries(localStorage),
    session: Object.keys(sessionStorage).sort(),
  }));
  for (const [key, value] of storage.local) {
    assert.ok(!key.startsWith('bik-'), `Unexpected localStorage key ${key}`);
    assert.ok(![company, omanPhone, normalizedOmanPhone, '91234567'].some(text => key.includes(text) || value.includes(text)),
      'Visitor identity reached localStorage');
  }
  return storage.session.map(key => key.replace(/:[0-9a-f-]{36}$/iu, ':<sessionId>'));
}
