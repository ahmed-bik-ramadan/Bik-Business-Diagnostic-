import { Paragraph } from './SentenceText';
import React, { useEffect, useId, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface LegalPageProps {
  title: string;
  sections: readonly (readonly [heading: string, content: string])[];
}

export default function LegalPage({ title, sections }: LegalPageProps) {
  const pageRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    pageRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <main ref={pageRef} tabIndex={-1} aria-labelledby={titleId} dir="rtl" lang="ar"
      className="r1-reading min-h-screen py-8 md:py-14">
      <article className="rounded-[12px] bg-[var(--raised)] p-5 md:p-8">
        <Link to="/" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--text-2)] underline underline-offset-4 hover:text-[var(--text)]">
          <ArrowRight size={16} aria-hidden="true" /> صفحة الترحيب
        </Link>
        <h1 id={titleId} className="font-display text-3xl font-bold md:text-4xl">{title}</h1>
        <div className="mt-6 space-y-4">
          {sections.map(([heading, content]) => (
            <section key={heading} className="py-4 first:pt-0 last:pb-0">
              <h2 className="text-lg font-bold">{heading}</h2>
              <Paragraph className="mt-2 leading-8 text-[var(--text-2)]">{content}</Paragraph>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
