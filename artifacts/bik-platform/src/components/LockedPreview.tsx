import { Paragraph } from './SentenceText';
import React from 'react';
import { Lock } from 'lucide-react';

interface Props {
  /** Number of questions the client answered or skipped in this session. */
  questionCount: number;
  /** Number of diagnostic axes the platform evaluates. */
  axisCount: number;
}

const LOCKED_ITEMS = [
  'المؤشر العام وحالة كل محور من محاور شركتك',
  'أبرز الإشارات التي ظهرت من إجاباتك',
  'أولويتك الأولى للتحرك',
  'قراءة مالية مشروطة بالمدخلات التي أدخلتها'
];

/**
 * Shown before the client enters his details. It carries NO diagnostic content:
 * no score, status, headline or finding. Only counts and a list of what unlocks.
 */
export function LockedPreview({ questionCount, axisCount }: Props) {
  return <section data-testid="locked-preview" className="overflow-hidden rounded-[12px] bg-[var(--sunk)] p-5 text-[var(--text)] md:p-8">
    <span className="inline-flex items-center gap-2  text-xs font-bold text-[var(--text-2)]"><Lock size={13} /> ملخص موجز · مقفل حتى إدخال بياناتك</span>
    <h2 className="mt-4 font-display text-2xl font-bold md:text-3xl">تشخيصك جاهز</h2>
    <Paragraph className="mt-3 leading-8 text-[var(--text-2)]">حللنا {questionCount} إجابة على {axisCount} محاور. النتيجة موجزة ومقفلة الآن، ويظهر التحليل الكامل لشركتك بعد إدخال بياناتك وإرسال التقرير إلى المستشار عبر واتساب.</Paragraph>
    <ul className="mt-5 space-y-2.5 text-sm">
      {LOCKED_ITEMS.map(item => <li key={item} className="flex items-center gap-2.5 text-[var(--text-2)]"><Lock size={14} className="shrink-0 text-[var(--link)]" /> {item}</li>)}
    </ul>
  </section>;
}
