import assert from 'node:assert/strict';
import { platformCopy } from '../src/copy/platformCopy';
import { INTAKE_COPY_ENTRIES, INTAKE_OPTION_GROUPS, intakeCopy } from '../src/copy/intakeCopy';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { universalQuestions } from '../src/data/universalQuestions';
import { sectorQuestions } from '../src/data/sectorQuestions';
import { deltaQuestions } from '../src/data/deltaQuestions';
import { INTAKE_QUESTIONS_META } from '../src/data/intakeQuestionsData';
import { DEEP_TIER_QUESTIONS, UNIVERSAL_DEEP_QUESTIONS } from '../src/data/sectorFinancialTaxonomy';
import { DIAGNOSTIC_DIMENSIONS, POSITIVE_SIGNALS, NEGATIVE_SIGNALS, DATA_GAP_SIGNALS } from '../src/services/deterministicScoring';
import { APP_CONFIG, BIK_OFFERS, FOCUSED_WEEK_USD, MONTHLY_RETAINER_USD, EXECUTIVE_PROJECT_USD } from '../src/config/appConfig';
import { MIN_WAIT_MS } from '../src/services/transferGate';
import { dialectForCountry, questionnaireCopy } from '../src/services/dialect';
import { toastMessages } from '../src/data/toastMessages';
import { getSectorQuestions } from '../src/data/sectorRegistry';

const baseline = JSON.parse(readFileSync('scripts/fixtures/fixMasterBaseline.json', 'utf8'));
let passed = 0;
const check = (value: unknown, message: string) => { assert.ok(value, message); passed += 1; console.log(`PASS: ${message}`); };
const source = (file: string) => readFileSync(file, 'utf8');

// Baseline helpers: v11 invariants, with explicit owner-authorized revisions recorded
// in the fixture. Missions 5-A and 5-C change the approved review composition and start-mode journey only.
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const questionValues = (questions: any[]) => questions.map(question => ({ id: question.id,
  options: (question.options || []).map((option: any) => option.value),
  type: question.type, min: question.min, max: question.max, step: question.step, highIsBad: question.highIsBad,
  dependencies: question.dependencies, dependsOn: question.dependsOn })).sort((a, b) => a.id.localeCompare(b.id, 'en'));
function syntax(file: string, text = source(file)) { return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true,
  file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.jsx') ? ts.ScriptKind.JSX : ts.ScriptKind.TS); }
function structure(node: ts.Node): unknown {
  // B-009 permits a display label separate from the existing stored value.
  if (ts.isElementAccessExpression(node) && ts.isArrayLiteralExpression(node.expression)
    && node.expression.elements.every(ts.isStringLiteral) && node.argumentExpression.getText() === 'optionIndex'
    && ts.isJsxExpression(node.parent)) return [ts.SyntaxKind.Identifier, 'v'];
  if (ts.isParameter(node) && node.name.getText() === 'optionIndex') return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)
    || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) return [node.kind];
  if (ts.isIdentifier(node) || ts.isNumericLiteral(node)) return [node.kind, node.getText()];
  const children: unknown[] = [];
  ts.forEachChild(node, child => { const value = structure(child); if (value !== null) children.push(value); });
  return [node.kind, children];
}
const bankValues = {
  universal: questionValues(universalQuestions), sector: questionValues(Object.values(sectorQuestions).flat()),
  delta: questionValues(Object.values(deltaQuestions).flat()), intake: questionValues(Object.values(INTAKE_QUESTIONS_META)),
  deep: questionValues([...Object.values(DEEP_TIER_QUESTIONS).flat(), ...UNIVERSAL_DEEP_QUESTIONS])
};
// End baseline helpers.

for (const [bank, values] of Object.entries(bankValues)) {
  check(digest(values) === baseline.banks[bank], `${bank}: option values, IDs, numeric bounds and dependencies match v11`);
}
check(digest({ DIAGNOSTIC_DIMENSIONS, POSITIVE_SIGNALS, NEGATIVE_SIGNALS, DATA_GAP_SIGNALS }) === baseline.scoringRules,
  'scoring rules and categorical answer keys match v11');
// Missions 10 and 10B revise the following interfaces and storage calls.
// R1 updates the presentation fingerprints for owner-authorized view changes.
const revisedStructure = {
  'src/pages/SectorSelect.tsx': '248fe07f7398d2438ae2e471dac4dc4035a2736256eb940d8ecc6ec8857bc45d',
  'src/components/report/ReportDetails.tsx': 'ebd3dd8e5e260725351a17238df5db9a6a5f7e08ea9d117b154d2193ad548120',
  'src/components/ErrorBoundary.tsx': '96e504a910b96f42545066baa3e918b2f338831d538583c02c1bd48c0e90f895',
  // Mission 28 derives currency at intake and excludes it from the visitor question flow.
  'src/pages/CompanyIntake.tsx': '4655367e6995309cb142fb3c6ae36c6cca4ea41150769e11f6cbdbcbcd0ec152',
  // Mission 33 loads the Saudi sector wording on questionnaire entry and waits before displaying it.
  'src/pages/Questionnaire.tsx': '5cd4a6752c0111f8a38243fe12c7ab9009e4fcf65b11d68f599a9e85e7f50fe1',
  'src/services/adaptiveDiagnosticEngine.ts': '0f0065f5c10c4eb20a771b7e4e9be1f16c2d66e391b34cb48ebef326daad4538',
  'src/services/dialect.ts': '7633c45b6d299fddac9f94267814b0d02d738d13d320a27a04319441314abd1d',
  'src/services/evidenceSwot.ts': '88584caaaa5395076d73c8560ce05a6bde5a3c5609c1af290a451e38b3210af4',
  'src/services/reportGenerator.ts': '6377cdcc08004128737a289ec227bc0ded44984ad1e433ab5508dcf014132038',
  'src/pages/Processing.tsx': '547b45d6da70c5a32c8508977a08a138797a85c7510230964c89d0d63f5f1bad',
  // Mission 11D updates the sector formulas and their report consumers.
  'src/components/report/ReportPreview.tsx': '325cd82551f836e5ad0938aaa5c612fffd9a66e64efb52ea2c1cf8162324ff43',
  'src/data/sectorFinancialTaxonomy.ts': '0f11c60211d80923473c7306f76670f6a569ef0db603bbddb37bf5f5786c7b71',
  'src/services/dualLayerReport.ts': '97105505d8e4eda2ab205feb7be7c239b339a06b4461263387e287b2a2941638',
  // Mission 11C replaces the three financial projections with unit sensitivities.
  'src/services/deterministicScoring.ts': 'c1d862892d0d06402ebbf8ac638133b45c66884d8b318d12e5568080b1f60397',
  'src/services/reportFallback.ts': '54eb6ce6226664e15d6c2bb8dfadde16d7ed481e25a95625148fd293879f01e9',
  'src/components/OfferCards.tsx': 'd53516d7dea9beed05565674b6fd3cea2bafbfb693f993f2aae466701ddecaff',
  'src/config/appConfig.ts': 'f05db41691ad87f60e473e61d40f939b3935c17a79aa4c83aa9c6323753be1a9',
  'src/pages/LeadGate.tsx': '5150f7bd18e191741091e51cf23ccb083db35b9441a8fac5a2b411780c01ee99',
  'src/pages/Report.tsx': '45b60bd2ad65e2bf68ed48345c90618f9c9b56414c9a10196572fa846758caad',
  'src/pages/ReportTransfer.tsx': '3a1eaa979e46580a51e989e046a132e95773ad8d70afb36d65c901a55ca03b2c',
  'src/pages/Welcome.tsx': '646e63dc5c8569e470d927bfc6d273638bc046196a47a81bbf29da0d84e35d99',
  'src/pages/consultant/ConsultantPage.jsx': '64eefc9867c2fa40a3519e0ec1c2de3eda68b85ee03173024eda44cf228911a7',
};
for (const [file, expected] of Object.entries({ ...baseline.structure, ...revisedStructure })) {
  check(digest(structure(syntax(file))) === expected, `${file}: executable structure, identifiers and numbers match the approved revision`);
}

const part3 = source('src/data/_part3.ts');
for (const [file, newText, oldText] of [
  ['src/data/_part3.ts', 'نعم، لكن جودتهم والتزامهم سيئان', 'نعم لكن جودتهم والالتزام سيء'],
  ['src/data/_part3.ts', 'لا — نعتمد على عمالتنا الخاصة', 'لا نعتمد على عمالتنا الخاصة'],
  ['src/data/_part3.ts', 'هل تستفيد من قاعدة بيانات العملاء لإرسال عروض شخصية وتذكير بموعد القصّة أو اللون؟', 'هل تستفيد من قاعدة بيانات العملاء لإرسال عروض شخصية تذكير بموعد القصة/اللون؟'],
  ['src/data/_part3.ts', 'لا — ننتظرهم ليتصلوا', 'لا ننتظرهم ليتصلوا'],
  ['src/data/toastMessages.ts', 'تحليل العناية الشخصية: هل تستفيد من قاعدة بيانات العملاء لإرسال عروض شخصية وتذكير بموعد القصّة أو اللون.', 'تحليل العناية الشخصية: هل تستفيد من قاعدة بيانات العملاء لإرسال عروض شخصية تذكير بموعد القصة/اللون.']
]) check(source(file).includes(newText) && !source(file).includes(oldText), `P0 corrected text is present and its original is absent: ${newText}`);
check(part3.includes('نعم — موثوقون ونديرهم جيداً') && part3.includes('نعم — نظام آلي يذكّرهم'), 'all companion P0 labels are corrected');
for (const country of ['مصر', 'السعودية', 'الإمارات', 'الكويت', 'المغرب']) {
  check(questionnaireCopy(dialectForCountry(country)).skip === 'تخطي', `${country}: A-0020 means skip`);
  check(questionnaireCopy(dialectForCountry(country)).remaining(7) === 'المتبقي تقريباً: 7 د', `${country}: time interpolation is preserved`);
}
check(!/skip:\s*'(?:عدي|أجّل|عدّي|عادي)'/.test(source('src/services/dialect.ts')), 'all old P0 dialect skip labels are absent');
check(source('src/services/dialect.ts').includes('${m}') && source('src/pages/SectorSelect.tsx').includes('«{searchQuery}»'),
  'literal interpolation tokens ${m} and {searchQuery} are preserved');

function filesUnder(folder: string): string[] { return readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
  ? filesUnder(`${folder}/${entry.name}`) : /\.(?:tsx?|jsx?)$/.test(entry.name) ? [`${folder}/${entry.name}`] : []); }
for (const file of filesUnder('src')) check(!source(file).includes('ا/ '), `${file}: no owner address without hamza`);
for (const file of Object.keys(baseline.structure)) {
  const tree = syntax(file);
  function visit(node: ts.Node) {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && /[ء-ي]/.test(node.text)) {
      assert.ok(!/[٠-٩۰-۹]|\.\.\./u.test(node.text), `${file}: non-Western digits or three dots in interface prose: ${node.text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
check(true, 'modified interface prose uses Western digits and the ellipsis character; parsing tables and code are excluded');

const intake = syntax('src/pages/CompanyIntake.tsx');
const storedArrays: string[][] = [];
function collectArrays(node: ts.Node) {
  if (ts.isArrayLiteralExpression(node) && node.elements.every(ts.isStringLiteral) && ts.isPropertyAccessExpression(node.parent)
    && node.parent.name.text === 'map') storedArrays.push(node.elements.map(item => (item as ts.StringLiteral).text));
  ts.forEachChild(node, collectArrays);
}
collectArrays(intake);
const fushaIntake = intakeCopy('fusha');
const optionGroups = Object.values(INTAKE_OPTION_GROUPS).map(keys => keys.map(fushaIntake.option));
const [intakeCountries, ...otherStoredArrays] = storedArrays;
assert.deepEqual(intakeCountries, [
  'مصر', 'السعودية', 'الإمارات', 'الكويت', 'قطر', 'البحرين', 'الأردن',
  'العراق', 'سوريا', 'سلطنة عمان', 'المغرب', 'تونس', 'ليبيا', 'الجزائر', 'أخرى',
]);
const addedCountries = new Set(['العراق', 'سوريا', 'سلطنة عمان', 'الجزائر']);
check(digest([
  intakeCountries.filter(country => !addedCountries.has(country)),
  ...otherStoredArrays,
  ...optionGroups.map(group => group.map(option => option.value)),
]) === baseline.intakeValueArrays, 'the original mapped intake values and their ordering still match v11');
check(optionGroups.filter(group => group.some(option => option.label !== option.value)).length === 4,
  'four intake label groups are separated from their stored values');
assert.equal(fushaIntake.option('planning.model.none').value, 'لم أطبق أياً من الأعلى');
assert.equal(fushaIntake.option('market.difference.unknown').value, 'لا أعرف بالضبط');
const intakeKeys = JSON.parse(source('../../docs/codex/DIALECT_INTAKE_KEYS.json'));
assert.deepEqual(intakeKeys, Object.entries(INTAKE_COPY_ENTRIES).map(([key, entry]) => ({ key, ...entry })));
const saudiIntake = JSON.parse(source('src/copy/saudi_intake.json')) as Partial<Record<keyof typeof INTAKE_COPY_ENTRIES, string>>;
for (const [key, entry] of Object.entries(INTAKE_COPY_ENTRIES)) {
  const intakeKey = key as keyof typeof INTAKE_COPY_ENTRIES;
  for (const dialect of ['egyptian', 'emirati', 'gulf', 'fusha'] as const) {
    assert.equal(intakeCopy(dialect).text(intakeKey), entry.fusha, key);
  }
  assert.equal(intakeCopy('saudi').text(intakeKey), saudiIntake[intakeKey] ?? entry.fusha, key);
}
check(true, 'the ordered intake handoff matches the fields and current text for every dialect');

assert.deepEqual(Object.keys(BIK_OFFERS), ['executiveProject', 'monthlyRetainer', 'focusedWeek']);
assert.deepEqual([EXECUTIVE_PROJECT_USD, MONTHLY_RETAINER_USD, FOCUSED_WEEK_USD], [5000, 499, 272]);
assert.deepEqual(Object.values(BIK_OFFERS).map(offer => offer.price), ['$5000', '$499', '$272']);
check(true, 'offer amounts, order and dollar-sign labels match the release');
check(MIN_WAIT_MS === 0 && APP_CONFIG.consultantWhatsApp === baseline.whatsapp, 'zero wait and consultant WhatsApp destination are unchanged');
const consultant = syntax('src/pages/consultant/ConsultantPage.jsx');
const stats = consultant.statements.flatMap(statement => ts.isVariableStatement(statement) ? statement.declarationList.declarations : [])
  .find(declaration => declaration.name.getText() === 'STATS')!;
check(digest(stats.initializer!.getText()) === 'f75846a9c1f7877f8a12e5c7191dfd0ad168dd94ec57c35b187bb7fd86d7ff29', 'the approved consultant figures and satisfaction goal match the Mission 10 revision');
const protectedFiles = { ...baseline.protectedFiles, 'src/services/chatPolicy.ts': 'aded94b7ae478febe94b6ed7e88ec8ade077f54be4bc6241262db9a8042cd0c3', 'src/services/reportTransferState.ts': '4d48851bde32a4eaea65c5b814213e64c7c971b387da35b2f9a7ed64d5cb6e41' };
for (const [file, expected] of Object.entries(protectedFiles)) {
  check(digest(source(file)) === expected, `${file}: sending/storage/chat policy matches its approved revision`);
}
for (const sector of ['healthcare', 'personal_care', 'professional', 'financial', 'energy']) {
  for (const question of getSectorQuestions(sector)) {
    if (!['no_show', 'proactive_crm_pc', 'actual_margin', 'aum_stability', 'esg_compliance'].includes(question.toastKey || '')) continue;
    const text = toastMessages[question.toastKey!]?.text || '';
    check(text.endsWith(question.question.replace(/؟$/, '.')), `${question.id}: paired question and toast remain aligned`);
  }
}
check(source('src/pages/Processing.tsx').includes('ولا تُرسل هذه الإجابات إلى خادم BIK أو نموذج خارجي')
  && source('src/components/ConsultantChat.tsx').includes("platformCopy['chat.privacy']")
  && platformCopy['chat.privacy'] === 'تُرسل المحادثة إلى خادم BIK ثم مزودها: سجل الرسائل والقطاع وحالة المحاور ونوع بدايتك (تحليل أو أزمة) وإشارات محدودة عن النتيجة والتوصية. لا تُرفق إجابات التشخيص أو بيانات الهوية المحفوظة؛ ويُنقّح نص الرسائل آلياً، لذا تجنّب كتابة بيانات شخصية.',
  'privacy copy distinguishes local diagnostic generation from optional server/provider chat');
console.log(`FIX MASTER: ${passed} PASSED, 0 FAILED`);
