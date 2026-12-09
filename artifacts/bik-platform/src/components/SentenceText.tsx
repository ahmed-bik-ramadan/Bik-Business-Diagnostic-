import React, { type ComponentProps, type ReactNode } from 'react';

const closing: Record<string, string> = {
  '(': ')', '[': ']', '{': '}', '«': '»', '‹': '›', '“': '”', '‘': '’', '"': '"', "'": "'",
};
const abbreviation = /(?:^|[^\p{L}])(?:\p{L}|هـ|Dr|Mr|Ms|St|Jr|Sr|[A-Z]{2})$/u;

export function splitSentences(text: string): string[] {
  const result: string[] = [];
  const expected: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const apostrophe = ch === "'" && /\p{L}/u.test(text[i - 1] ?? '') && /\p{L}/u.test(text[i + 1] ?? '');
    if (!apostrophe && expected.at(-1) === ch) {
      expected.pop();
      continue;
    }
    if (!apostrophe && Object.hasOwn(closing, ch)) {
      expected.push(closing[ch]);
      continue;
    }
    if (ch !== '.' || expected.length || text[i - 1] === '.' || abbreviation.test(text.slice(start, i))) continue;
    const next = /^\s+(?=[\u0600-\u06FFA-Za-z])/u.exec(text.slice(i + 1));
    if (!next) continue;
    const end = i + 1 + next[0].length;
    result.push(text.slice(start, end));
    start = end;
    i = end - 1;
  }
  result.push(text.slice(start));
  return result;
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function sliceChildren(children: ReactNode, start: number, end: number): ReactNode {
  let offset = 0;
  return React.Children.map(children, child => {
    const text = textOf(child);
    const from = start - offset;
    const to = end - offset;
    offset += text.length;
    if (text.length === 0) return from <= 0 && to > 0 ? child : null;
    if (from >= text.length || to <= 0) return null;
    if (from <= 0 && to >= text.length) return child;
    if (React.isValidElement<{ children?: ReactNode }>(child)) {
      return React.cloneElement(child, undefined, sliceChildren(child.props.children, from, to));
    }
    return text.slice(Math.max(0, from), to);
  });
}

export function SentenceText({ children }: { children: ReactNode }) {
  const sentences = splitSentences(textOf(children));
  if (sentences.length === 1) return <>{children}</>;
  let offset = 0;
  return <>{sentences.map(sentence => {
    const start = offset;
    offset += sentence.length;
    return <span className="block" key={start}>{sliceChildren(children, start, offset)}</span>;
  })}</>;
}

export function Paragraph({ children, ...props }: ComponentProps<'p'>) {
  return <p {...props}><SentenceText>{children}</SentenceText></p>;
}
