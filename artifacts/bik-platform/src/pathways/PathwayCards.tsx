import { Paragraph } from '../components/SentenceText';
import React, { useId } from 'react';
import type { PathwayCardContent } from './engine';

export default function PathwayCards({ pathways }: { pathways: readonly PathwayCardContent[] }) {
  const headingId = useId();
  if (pathways.length === 0) return null;

  return (
    <section dir="rtl" aria-labelledby={headingId}
      className="rounded-[12px] bg-[var(--raised)] p-5 md:p-8">
      <h2 id={headingId} className="font-display text-2xl font-bold">ما يظهر في المحورين الأضعف</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {pathways.map(({ id, headline, meaning, action }) => (
          <article key={id} data-pathway-id={id} className="min-w-0 rounded-lg bg-[var(--sunk)] p-4 md:p-5">
            <h3 className="font-bold leading-7">{headline}</h3>
            <Paragraph className="mt-2 break-words text-sm leading-7 text-[var(--text-2)]">{meaning}</Paragraph>
            <Paragraph className="mt-4 text-xs font-bold text-[var(--text-2)]">ما نفعله</Paragraph>
            <Paragraph className="mt-1 break-words text-sm leading-7 text-[var(--text-2)]">{action}</Paragraph>
          </article>
        ))}
      </div>
      <Paragraph className="mt-4 text-sm leading-7 text-[var(--text-2)]">هذه فرضيات نفحصها معك، وليست أحكاماً على شركتك.</Paragraph>
    </section>
  );
}
