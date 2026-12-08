import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APP_CONFIG } from '../src/config/appConfig';

const welcome = fs.readFileSync('src/pages/Welcome.tsx', 'utf8');
assert.equal(welcome.includes('بإشراف أ/ أحمد رمضان — مستشار تطوير وحلول الأعمال'), true, 'consultant identity is visible');
assert.ok(welcome.includes('قبل أن تصرف أموالك لزيادة المبيعات… اعرف أين تختنق أرباحك.'), 'complete approved headline is present');
assert.ok(welcome.includes('BIK هي عينك الثالثة؛ ترى ما يغيب عنك وسط انشغالك اليومي: أين تختنق أرباح شركتك، ولماذا، وماذا يكلّفك تجاهل ذلك. ويمكنك إرسال التقرير إلى أ/ أحمد رمضان عبر واتساب لمناقشته في المكالمة.'), 'the full original opening paragraph is present');
// Mission 5-C intentionally replaces the single CTA with the two approved start cards.
assert.equal(welcome.includes('data-testid="start-analysis"') && welcome.includes('data-testid="start-crisis"'), true, 'both approved start cards are present');
assert.equal(welcome.includes("platformCopy['start.analysis.title']") && welcome.includes("platformCopy['start.crisis.title']"), true, 'approved card labels come from the copy deck');
assert.equal(welcome.includes('<motion'), false, 'welcome page has no decorative entrance motion');
const tokens = fs.readFileSync('src/styles/tokens.css', 'utf8');
assert.match(tokens, /--brand:#191970/, 'R1 ink identity color is defined once');
assert.match(tokens, /--bg:#F7F3EA/, 'R1 paper surface is defined in the palette');
assert.ok(welcome.includes('/assets/brand/bik-royal-light.webp'), 'welcome uses the supplied original logo');
assert.equal(APP_CONFIG.consultantWhatsApp, '201066966515', 'public consultant phone remains the approved number');

console.log('Welcome identity contract: PASS');
