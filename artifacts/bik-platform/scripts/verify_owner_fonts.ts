import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { OWNER_FONTS, ownerFontExists } from '../ownerFonts';

const samples = {
  heading: 'main h1',
  subheading: 'main h2',
  body: '.r1-welcome-lead p:nth-of-type(2)',
  button: '[data-testid=start-analysis]',
  latin: 'footer [lang=en]',
};
const server = await preview({ configFile:false, logLevel:'error', preview:{host:'127.0.0.1',port:0} });
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:'+(server.httpServer.address() as AddressInfo).port);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('DOM.enable');
  await devtools.send('CSS.enable');
  const {root} = await devtools.send('DOM.getDocument');
  const missing: string[] = [];
  for (const font of OWNER_FONTS) {
    const sample = page.locator(samples[font.role]).first();
    await sample.scrollIntoViewIfNeeded();
    await page.evaluate(()=>document.fonts.ready);
    const {nodeId} = await devtools.send('DOM.querySelector',{nodeId:root.nodeId,selector:samples[font.role]});
    assert.ok(nodeId, font.role);
    const {fonts} = await devtools.send('CSS.getPlatformFontsForNode',{nodeId});
    const present = ownerFontExists(font.file);
    if (!present) missing.push(font.file);
    const stack = await sample.evaluate(node=>getComputedStyle(node).fontFamily);
    assert.ok(stack.includes(font.family), font.role + ': owner face is first in the selected role');
    console.log(JSON.stringify({role:font.role,expected:font.file,present,stack,used:fonts.map(f=>({family:f.familyName,glyphs:f.glyphCount}))}));
  }
  console.log('FONT FILES MISSING: '+(missing.join(', ')||'none'));
} finally {
  await browser.close();
  await server.close();
}
