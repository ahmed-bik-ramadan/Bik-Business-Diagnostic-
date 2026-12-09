import { existsSync } from 'node:fs';
import type { Plugin } from 'vite';

export const OWNER_FONTS = [
  { role: 'heading', family: 'فلسطين', file: 'palestine.woff2', weight: 700 },
  { role: 'subheading', family: 'عام الجمل/عام الإبل', file: 'aam-al-jamal.woff2', weight: 700 },
  { role: 'body', family: 'روشن', file: 'roshan.woff2', weight: 400 },
  { role: 'button', family: 'البُردَة', file: 'al-burda.woff2', weight: 600 },
  { role: 'latin', family: 'BIK Owner Serif', file: 'owner-serif.woff2', weight: 400 },
] as const;

export function ownerFontExists(file: string) {
  return existsSync(new URL('./public/assets/fonts/' + file, import.meta.url));
}

export function ownerFontFaces(): Plugin {
  return {
    name: 'bik-owner-font-faces',
    transformIndexHtml() {
      const css = OWNER_FONTS.filter(font => ownerFontExists(font.file)).map(({ family, file, weight }) =>
        `@font-face { font-family: '${family}'; src: url('/assets/fonts/${file}') format('woff2'); font-weight: ${weight}; font-display: swap; }`,
      ).join('\n');
      return css ? [{ tag: 'style', attrs: { 'data-bik-owner-fonts': '' }, children: css, injectTo: 'head' }] : [];
    },
  };
}
