import React, { type ReactNode } from 'react';
import { ScoreRing, type RingTone } from '../design/ScoreRing';
import type { ClientExecutiveReport } from '../../types/dualLayer';
import { declaredSectorRows, formatOnePointSensitivity } from '../../services/blindSpotCalculator';

interface Props { clientReport: ClientExecutiveReport; children?: ReactNode; }

const statusLabels: Record<string, string> = {
  Observed: 'إشارة من إجاباتك',
  Hypothesis: 'تفسير محتمل يحتاج إلى تحقق',
  Validated: 'استنتاج تدعمه الإجابات',
  'Insufficient Data': 'بيانات غير كافية'
};

const overallTones: Record<string, RingTone> = {
  'يحتاج معالجة مرتبة الأولويات لوقف تسرب الموارد.': 'critical',
  'مستوى تشغيلي متوسط يحتاج تحسينات هيكلية': 'improve',
  'استقرار تشغيلي جيد مع فرص واعدة للتوسع المدروس': 'stable',
  'مستقر': 'stable',
};

export function ReportPreview({ clientReport: report, children }: Props) {
  const valueModel = report.financial_impact?.declaredValueModel;
  const declaredRows = declaredSectorRows(report.financial_impact?.sector_blind_spots);
  const currency = report.financial_impact?.currency;
  const computed = !(report.health_score_computed === false || !Number.isFinite(Number(report.health_score)));
  const overallLabel = computed
    ? `المؤشر ${report.health_score} من 100، ${report.health_label}، التغطية ${report.coverage}%، الثقة ${report.confidence}`
    : `المؤشر غير محسوب · ${report.health_label}`;
  return <div className="space-y-4">
    <section data-testid="preview-summary" className="rounded-[12px] bg-[var(--raised)] p-4 md:p-8">
      <p className="text-xs font-bold text-[var(--text-2)]">الخلاصة التنفيذية</p>
      <h2 className="mt-2 font-display text-2xl font-bold md:text-3xl">قراءة نشاطك كما ظهر من الإجابات</h2>
      <p className="mt-4 leading-8 text-[var(--text)]">{report.executive_diagnosis.headline}</p>
      <p className="mt-4 text-sm leading-7 text-[var(--text-2)]">قراءة إرشادية لإجاباتك، وليست تدقيقاً مالياً أو توقعاً لنتائج مستقبلية.</p>
      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <div><dt className="inline">التغطية </dt><dd className="inline font-semibold"><bdi dir="ltr">{report.coverage}%</bdi></dd></div>
        <div><dt className="inline">الثقة </dt><dd className="inline font-semibold">{report.confidence}</dd></div>
      </dl>
      <div className="mt-4 grid justify-items-center gap-2">
        <ScoreRing value={computed ? Number(report.health_score) : undefined} size="large"
          tone={computed ? overallTones[report.health_label] ?? 'brand' : 'unknown'}
          emptyText="المؤشر غير محسوب" label={overallLabel} />
        <p className="text-center text-sm text-[var(--text-2)]">{report.health_label}</p>
      </div>
    </section>
    {children}

    <section data-testid="preview-signals" className="rounded-[12px] border border-[var(--border-input)] bg-[var(--raised)] p-5 md:p-7">
      <p className="text-xs font-bold text-[var(--text-2)]">ما ظهر في الإجابات</p>
      <h2 className="mt-1 font-display text-xl font-bold">إشارات مصنّفة حسب أساسها</h2>
      <div className="mt-4 space-y-3">
        {(report.what_we_discovered || []).slice(0, 3).map((finding, index) => <article key={`${finding.title}-${index}`} className="rounded-lg border-r-2 border-[var(--border-input)] bg-[var(--sunk)] p-4">
          <p className="text-xs font-bold text-[var(--text-2)]">{statusLabels[finding.status] || finding.status}</p>
          <h3 className="mt-1 font-bold">{finding.title}</h3>
          <p className="mt-2 text-sm leading-7 text-[var(--text-2)]">{finding.explanation}</p>
          {finding.evidence_reference && <p className="mt-2 text-xs leading-6 text-[var(--text-2)]">الأساس: {finding.evidence_reference}</p>}
        </article>)}
        {!report.what_we_discovered?.length && <p className="text-sm leading-7 text-[var(--text-2)]">لا تتوافر إشارات كافية لعرض استنتاج محدد.</p>}
      </div>
    </section>

    <section data-testid="preview-priority" className="rounded-[12px] border border-[var(--border-input)] bg-[var(--raised)] p-5 md:p-7">
      <p className="text-xs font-bold text-[var(--text-2)]">الخطوة التالية</p>
      <h2 className="mt-1 font-display text-xl font-bold">أولوية قابلة للمراجعة</h2>
      {(report.top_priorities || []).slice(0, 1).map(priority => <div key={priority.rank} className="mt-3">
        <h3 className="font-bold">{priority.title}</h3><p className="mt-2 text-sm leading-7 text-[var(--text-2)]">{priority.why_it_matters}</p>
        <p className="mt-2 text-sm leading-7"><strong>خطوة أولى:</strong> {priority.first_action}</p>
      </div>)}
      {!report.top_priorities?.length && <p className="mt-3 text-sm leading-7 text-[var(--text-2)]">استكمال البيانات التي قد تغيّر القرار قبل اعتماد خطة تنفيذ.</p>}
      {report.sector_sensitivities?.map(spot => (
        <p key={spot.id} className="mt-2 text-sm leading-7 text-[var(--text-2)]">
          {formatOnePointSensitivity(spot.name, spot.monthlyAmount, currency)}
        </p>
      ))}
    </section>

    <section data-testid="preview-financial" className="rounded-[12px] border border-[var(--border-input)] bg-[var(--sunk)] p-5 md:p-7">
      <p className="text-xs font-bold text-[var(--text-2)]">ميزان القرار</p>
      <h2 className="mt-1 font-display text-xl font-bold">ما تستعيده بقرار واحد</h2>
      {valueModel?.isComputable ? <>
        <p className="mt-3 text-sm leading-7 text-[var(--text-2)]">بحسب مدخلاتك أنت وافتراضات النموذج المعلنة: قرار واحد محسوم يعيد إليك ما يقارب {valueModel.grossImpactLow}–{valueModel.grossImpactHigh} {valueModel.currency} خلال {valueModel.evaluationDays} يوماً — وتبدأ الاستعادة حين تُحسم نقطة الاختناق.</p>
        <p className="mt-2 text-xs leading-6 text-[var(--text-2)]">وبالمقابل: كل يوم انتظار يؤجّل هذه الاستعادة على حال. هذا تقدير مشروط بمدخلاتك وليس وعداً مالياً؛ وهو ما يجعل قرارك عندها حساباً لا انفعالاً.</p>
      </> : <>
        <p className="mt-3 text-sm leading-7 text-[var(--text-2)]">لا يُحسب هذا الميزان بأمانة من البيانات الحالية، ولن يُختلق رقم لا يقوم على أرض صلبة. ما ينقص التحقق: {valueModel?.gaps.join('، ') || 'معلومات مالية إضافية للتحقق'}.</p>
        <p className="mt-2 text-xs leading-6 text-[var(--text-2)]">استكمال هذا النقص هو أول عمل مشترك مع أ/ أحمد، ومكالمتكما المجانية تبدأ من عنده.</p>
      </>}
      {declaredRows.length > 0 && <div className="mt-4 space-y-2 rounded-lg border border-[var(--border-input)] bg-[var(--sunk)] p-4" data-testid="preview-blind-spots">
        <p className="text-xs font-bold text-[var(--text-2)]">من أرقامك المصرَّح بها في التشخيص العميق: ما يتركه كل شهر بين يديك</p>
        {declaredRows.map(spot => <p key={spot.name} className="text-sm leading-7 text-[var(--text-2)]">{spot.name}: قرابة {spot.monthly_amount.toLocaleString('en-US')} {report.financial_impact?.currency} شهرياً</p>)}
        <p className="text-xs leading-6 text-[var(--text-2)]">أرقام مشتقة من إجاباتك أنت بمعادلات محاسبية معلنة، ليست وعداً ولا تدقيقاً.</p>
      </div>}
    </section>
  </div>;
}
