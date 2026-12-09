import { Paragraph } from '../SentenceText';
import React from 'react';
import { ScoreRing, type RingTone } from '../design/ScoreRing';
import { GlassIcon } from '../design/GlassIcon';
import type { ClientExecutiveReport, EvidenceBasedSwot } from '../../types/dualLayer';
import type { DiagnosticReport } from '../../types';
import type { AxisDetail } from '../../services/deterministicScoring';
import { DIAGNOSTIC_DIMENSIONS } from '../../services/deterministicScoring';
import { scrubInternalIds } from '../../services/internalIdScrub';

interface Props {
  clientReport: ClientExecutiveReport;
  report: DiagnosticReport;
  axisScores: Record<string, number> | null;
  axisDetails: Record<string, AxisDetail> | null;
}

const quadrants: Array<{ key: keyof EvidenceBasedSwot; title: string }> = [
  { key: 'strengths', title: 'نقاط القوة' },
  { key: 'weaknesses', title: 'نقاط الضعف' },
  { key: 'opportunities', title: 'الفرص' },
  { key: 'threats', title: 'التهديدات' }
];

const axisTones = {
  مستقر: 'stable',
  'يحتاج تحسين': 'improve',
  'نقطة حرجة': 'critical',
  'بيانات غير كافية': 'unknown',
} as const;

const severity = {
  critical: { label: 'حرجة', tone: 'critical' },
  high: { label: 'عالية', tone: 'improve' },
  medium: { label: 'متوسطة', tone: 'improve' },
} as const;

export function swotDisplayText(text: string) {
  const separator = text.indexOf(': ');
  if (separator < 0) return text;
  const title = text.slice(0, separator);
  const description = text.slice(separator + 2);
  return description === `نقطة ضعف تشغيلية: ${title}` ? description : text;
}

export function ReportDetails({ clientReport, report, axisScores, axisDetails }: Props) {
  const axes = Object.keys(DIAGNOSTIC_DIMENSIONS);
  const issues: Array<{ title: string; detail: string; status: string; evidence?: string; tone?: Exclude<RingTone, 'brand'> }> = [
    ...(report.blind_spots || []).map(item => ({
      title: item.name,
      detail: item.description,
      status: `نقطة عمياء · ${Object.hasOwn(severity, item.impact_level) ? severity[item.impact_level].label : 'غير محددة'}`,
      tone: Object.hasOwn(severity, item.impact_level) ? severity[item.impact_level].tone : 'unknown' as const,
      evidence: item.source_question
    })),
    ...(report.diagnostic_findings?.observed_weaknesses || []).map(item => ({
      title: item.dimension,
      detail: item.findingDescription,
      status: 'إشارة من إجاباتك',
      evidence: item.sourceQuestionId
    })),
    ...(report.diagnostic_findings?.hypotheses || []).map(item => ({
      title: item.dimension,
      detail: item.title,
      status: `تفسير محتمل · ثقة ${Math.round(item.confidence * 100)}%`,
      evidence: item.missingEvidence.join('، ')
    })),
    ...(report.diagnostic_findings?.validated_diagnoses || []).map(item => ({
      title: item.dimension,
      detail: item.title,
      status: `استنتاج تدعمه الإجابات · ثقة ${Math.round(item.confidence * 100)}%`,
      evidence: item.evidenceRefs.join('، ')
    })),
    ...(report.diagnostic_findings?.data_gaps || []).map(item => ({
      title: item.dimension,
      detail: item.impactOnDiagnosis,
      status: 'فجوة بيانات',
      evidence: item.missingQuestions.join('، ')
    })),
    ...(clientReport.data_gaps || []).map(item => ({
      title: item.metric_label,
      detail: item.impact_on_diagnosis,
      status: 'بيانات غير كافية',
      evidence: item.credibility_note
    })),
    ...(clientReport.what_we_discovered || []).map(item => ({
      title: item.title,
      detail: `${item.explanation} ${item.business_consequence}`.trim(),
      status: item.status === 'Observed' ? 'إشارة من إجاباتك'
        : item.status === 'Hypothesis' ? 'تفسير محتمل يحتاج إلى تحقق'
        : item.status === 'Validated' ? 'استنتاج تدعمه الإجابات'
        : 'بيانات غير كافية',
      evidence: scrubInternalIds(item.evidence_reference)
    }))
    // Internal codes never reach the screen: every evidence string is scrubbed before display.
  ].map(issue => ({ ...issue, evidence: issue.evidence ? scrubInternalIds(issue.evidence) : issue.evidence }))
    .filter(issue => !issue.evidence || issue.evidence.length > 0);

  return <div className="space-y-5">
    <section data-testid="results-six-axes" className="rounded-[12px] bg-[var(--raised)] p-4 md:p-7">
      <Paragraph className="text-xs font-bold text-[var(--text-2)]">محاور التشخيص</Paragraph>
      <h2 className="mt-1 font-display text-xl font-bold">المحاور الستة وأهلية البيانات</h2>
      <Paragraph className="mt-2 text-sm leading-7 text-[var(--text-2)]">المحور الذي لا يملك إجابات كافية يظهر كفجوة، لا كدرجة مؤكدة.</Paragraph>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {axes.map(name => {
          const detail = axisDetails?.[name];
          const score = axisScores?.[name] ?? detail?.score;
          const eligible = Boolean(detail && detail.status !== 'بيانات غير كافية' && Number.isFinite(score));
          const status = detail?.status || 'بيانات غير كافية';
          const tone = eligible ? axisTones[status] ?? 'unknown' : 'unknown';
          const value = eligible ? Math.round(score!) : undefined;
          const label = eligible
            ? `${name}: ${value} من 100، ${status}، تغطية ${detail!.coverage}%، ثقة ${detail!.confidence}`
            : `${name}: بيانات غير كافية`;
          return <article key={name} className="r1-axis min-w-0 py-3">
            <h3 className="text-sm font-bold md:text-base">{name}</h3>
            <ScoreRing tone={tone} value={value} label={label} />
            <Paragraph className="flex items-center gap-2 text-sm font-semibold"><GlassIcon symbol={tone} />
              {eligible ? status : 'بيانات غير كافية'}
            </Paragraph>
            {eligible ? <dl className="mt-2 grid gap-1 text-sm text-[var(--text-2)]">
              <div><dt className="inline">تغطية </dt><dd className="inline"><bdi dir="ltr">{detail!.coverage}%</bdi></dd></div>
              <div><dt className="inline">ثقة </dt><dd className="inline">{detail!.confidence}</dd></div>
            </dl> : <Paragraph className="mt-2 text-sm text-[var(--text-2)]">لا تعرض BIK درجة لهذا المحور دون مدخلات كافية.</Paragraph>}
            {detail?.dataGaps?.length ? <Paragraph className="mt-2 text-sm leading-6 text-[var(--text-2)]">المطلوب: {detail.dataGaps.join('، ')}</Paragraph> : null}
          </article>;
        })}
      </div>
    </section>

    <section data-testid="results-swot" className="rounded-[12px] bg-[var(--raised)] p-4 md:p-7">
      <Paragraph className="text-xs font-bold text-[var(--text-2)]">تحليل SWOT المدعوم بالأدلة</Paragraph>
      <h2 className="mt-1 font-display text-xl font-bold">الأربع خانات</h2>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {quadrants.map(({ key, title }) => {
          const items = clientReport.swot?.[key] || [];
          return <article key={key} className="rounded-lg bg-[var(--sunk)] p-4">
            <h3 className="font-bold">{title} <span className="text-xs font-normal">({items.length})</span></h3>
            {items.length ? <ul className="mt-3 space-y-3">
              {items.map((item, index) => <li key={`${item.text}-${index}`} className="text-sm leading-7">
                <Paragraph>{swotDisplayText(item.text)}</Paragraph>
                <Paragraph className="mt-1 text-xs text-[var(--text-2)]">{item.classification === 'OBSERVED' ? 'ملاحظة من إجابة' : item.classification === 'CALCULATED' ? 'محسوب' : item.classification === 'DERIVED' ? 'استنتاج مشتق' : 'سياق قطاعي'}{item.evidence_label ? ` · ${scrubInternalIds(item.evidence_label)}` : ''}</Paragraph>
              </li>)}
            </ul> : <Paragraph className="mt-3 text-sm text-[var(--text-2)]">لا توجد إشارة كافية في هذا الجانب.</Paragraph>}
          </article>;
        })}
      </div>
    </section>

    <section data-testid="results-issue-board" className="rounded-[12px] bg-[var(--raised)] p-4 md:p-7">
      <Paragraph className="text-xs font-bold text-[var(--text-2)]">لوحة الإشارات والفجوات</Paragraph>
      <h2 className="mt-1 font-display text-xl font-bold">كل ما يستحق المراجعة</h2>
      <Paragraph className="mt-2 text-sm leading-7 text-[var(--text-2)]">نعرض العناصر التي أنتجها محرك التشخيص دون الاقتصار على أعلى نقطة أو إخفاء البيانات الناقصة.</Paragraph>
      {issues.length ? <div className="mt-5 space-y-3">
        {issues.map((issue, index) => <article key={`${issue.title}-${index}`} className="rounded-lg bg-[var(--sunk)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">{issue.title || 'عنصر يحتاج مراجعة'}</h3>
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">{issue.tone && <GlassIcon symbol={issue.tone} />}{issue.status}</span>
          </div>
          <Paragraph className="mt-2 text-sm leading-7 text-[var(--text-2)]">{issue.detail || 'لا تتوافر تفاصيل إضافية في هذه الجلسة.'}</Paragraph>
          {issue.evidence && <Paragraph className="mt-2 text-xs leading-6 text-[var(--text-2)]">الأساس أو المعلومة الناقصة: {issue.evidence}</Paragraph>}
        </article>)}
      </div> : <Paragraph className="mt-4 rounded-lg bg-white p-4 text-sm leading-7 text-[var(--text-2)]">لم تنتج الإجابات عناصر إضافية قابلة للتصنيف؛ راجع المحاور وفجوات البيانات أعلاه.</Paragraph>}
    </section>
  </div>;
}
