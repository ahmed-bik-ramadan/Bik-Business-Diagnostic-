import assert from 'node:assert/strict';
import { loadSaudiSectorQuestions, localizeQuestion } from '../src/copy/dialectQuestions';
import saudiBatch from '../src/copy/saudi_universal_batch1.json';
import saudiSectors from '../src/copy/saudi_sectors.json';
import saudiIntake from '../src/copy/saudi_intake.json';
import { INTAKE_COPY_ENTRIES, intakeCopy } from '../src/copy/intakeCopy';
import { universalQuestions, type UniversalQuestion } from '../src/data/universalQuestions';
import { sectorQuestions } from '../src/data/sectorQuestions';
import { deltaQuestions } from '../src/data/deltaQuestions';
import { dialectForCountry } from '../src/services/dialect';

const fields = ['question', 'label', 'placeholder', 'unit'] as const;
const allowed = new Set<string>([...fields, 'options']);
const items = Object.entries(saudiBatch.items);
const bank = new Map(universalQuestions.map(question => [question.id, question]));
const numbers = (text?: string) => text?.match(/\p{Nd}+(?:[.,٫٬]\p{Nd}+)*/gu) ?? [];
type Overlay = Partial<Record<(typeof fields)[number], string>> & { options?: Record<string, string> };
type SectorOverlay = Awaited<ReturnType<typeof loadSaudiSectorQuestions>>;

function verifyText(expected: string | undefined, actual: unknown, context: string) {
  assert.ok(typeof actual === 'string' && actual.trim(), `${context}: nonempty text`);
  assert.deepEqual(numbers(actual), numbers(expected), `${context}: original numbers`);
}

function verifyQuestionOverlay(original: UniversalQuestion, copy: Overlay, sectorOverlay?: SectorOverlay) {
  const { id } = original;
  for (const field of Object.keys(copy)) assert.ok(allowed.has(field), `${id}: unsupported field ${field}`);
  for (const field of fields) {
    if (Object.hasOwn(copy, field)) verifyText(original[field], copy[field], `${id}.${field}`);
  }

  const labels = copy.options ?? {};
  assert.deepEqual(Object.keys(labels).sort(), (original.options ?? []).map(option => option.value).sort(), `${id}: option keys`);
  for (const { value, label } of original.options ?? []) verifyText(label, labels[value], `${id}.options.${value}`);

  const snapshot = structuredClone(original);
  const localized = localizeQuestion(original, dialectForCountry('السعودية'), sectorOverlay);
  const { options: optionLabels, ...text } = copy;
  const expected = {
    ...original,
    ...text,
    ...(optionLabels && original.options
      ? { options: original.options.map(option => ({ ...option, label: optionLabels[option.value] })) }
      : {}),
  };
  assert.deepEqual(localized, expected, `${id}: only the display text changes`);
  assert.deepEqual(original, snapshot, `${id}: original question is unchanged`);
}

assert.equal(saudiBatch.dialect, 'saudi');
assert.equal(items.length, 34);
assert.deepEqual(items.map(([id]) => id).sort(), universalQuestions.map(question => question.id).filter(id => id !== 'u35').sort());
for (const [id, copy] of items) verifyQuestionOverlay(bank.get(id)!, copy);

const sectorBank = [...Object.values(sectorQuestions).flat(), ...Object.values(deltaQuestions).flat()];
const sectorById = new Map(sectorBank.map(question => [question.id, question]));
const sectorIds = Object.keys(saudiSectors.items);
assert.equal(saudiSectors.dialect, 'saudi');
assert.equal(sectorBank.length, 249);
assert.equal(sectorById.size, 249, 'no duplicate sector or delta IDs');
assert.deepEqual(sectorIds.sort(), [...sectorById.keys()].sort(), 'exact sector and delta IDs');
assert.ok(sectorIds.every(id => !Object.hasOwn(saudiBatch.items, id)), 'no collision with the universal overlay');
const sectorPromise = loadSaudiSectorQuestions();
assert.equal(loadSaudiSectorQuestions(), sectorPromise, 'one cached sector import');
const sectorOverlay = await sectorPromise;
assert.deepEqual(sectorOverlay, saudiSectors.items);
const unitSymbols = (text?: string) => text?.match(/[%٪$]/gu) ?? [];
for (const original of sectorBank) {
  const copy = sectorOverlay[original.id];
  assert.ok(Object.hasOwn(copy, 'question'), `${original.id}: question text is required`);
  verifyQuestionOverlay(original, copy, sectorOverlay);
  if (Object.hasOwn(copy, 'unit')) assert.equal(copy.unit, original.unit, `${original.id}: original unit`);
  for (const field of fields) {
    if (Object.hasOwn(copy, field)) assert.deepEqual(unitSymbols(copy[field]), unitSymbols(original[field]), `${original.id}.${field}: unit symbols`);
  }
  for (const { value, label } of original.options ?? []) {
    assert.deepEqual(unitSymbols(copy.options?.[value]), unitSymbols(label), `${original.id}.${value}: unit symbols`);
  }
}
const healthcare = sectorById.get('h01')!;
assert.notEqual(saudiSectors.items.h01.question, healthcare.question);
assert.equal(localizeQuestion(healthcare, dialectForCountry('السعودية'), sectorOverlay).question, saudiSectors.items.h01.question);
assert.equal(localizeQuestion(healthcare, dialectForCountry('مصر'), sectorOverlay).question, healthcare.question);

for (const country of ['مصر', 'الإمارات', 'الكويت', 'المغرب', '']) {
  for (const question of [...universalQuestions, ...sectorBank]) {
    assert.equal(localizeQuestion(question, dialectForCountry(country), sectorOverlay), question, `${country}: ${question.id}`);
  }
}
const original = bank.get('u01')!;
const absentField = fields.find(field => !Object.hasOwn(saudiBatch.items.u01, field));
assert.ok(absentField);
const withFallback = { ...original, [absentField]: 'Existing text' };
assert.equal(localizeQuestion(withFallback, 'saudi')[absentField], withFallback[absentField], 'a missing field keeps the original');
const sectorQuestion = { ...original, id: 'sector-only' };
assert.equal(localizeQuestion(sectorQuestion, 'saudi'), sectorQuestion, 'a question outside the batch is unchanged');
assert.equal(localizeQuestion(bank.get('u35')!, 'saudi'), bank.get('u35'));
const intakeKeys = Object.keys(INTAKE_COPY_ENTRIES).sort() as (keyof typeof INTAKE_COPY_ENTRIES)[];
assert.equal(intakeKeys.length, 86);
assert.deepEqual(Object.keys(saudiIntake).sort(), intakeKeys, 'exactly the approved intake keys');
const saudi = intakeCopy(dialectForCountry('السعودية'));
for (const key of intakeKeys) {
  const original = INTAKE_COPY_ENTRIES[key];
  verifyText(original.fusha, saudiIntake[key], `intake.${key}`);
  assert.equal(saudi.text(key), saudiIntake[key], `intake.${key}: Saudi display`);
  if ('value' in original) {
    const option = saudi.option(key as Parameters<typeof saudi.option>[0]);
    assert.deepEqual(option, { value: original.value, label: saudiIntake[key] }, `intake.${key}: stored value`);
  }
}
for (const country of ['مصر', 'الإمارات', 'الكويت', 'قطر', 'البحرين', 'الأردن', 'المغرب', 'تونس', 'ليبيا', 'أخرى', '']) {
  const local = intakeCopy(dialectForCountry(country));
  for (const key of intakeKeys) {
    assert.deepEqual(Buffer.from(local.text(key)), Buffer.from(INTAKE_COPY_ENTRIES[key].fusha), `${country}: ${key}`);
  }
}
console.log('DIALECT OVERLAY: PASS (34 universal IDs, 249 sector and delta IDs, 86 intake keys, original values, numbers and units, h01 and fallback)');
