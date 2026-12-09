import { Paragraph, SentenceText } from '../components/SentenceText';
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useDiagnosticStore } from '../store/diagnosticStore';
import { LockedPreview } from '../components/LockedPreview';
import { DIAGNOSTIC_DIMENSIONS } from '../services/deterministicScoring';
import { buildDualLayerReport } from '../services/dualLayerReport';
import { buildWhatsAppReportParts } from '../services/reportTextDelivery';
import { isTransferDone } from '../services/reportTransferState';
import { NATIONAL_NUMBER_EXAMPLES, normalizePhoneNumber, sanitizeNationalInput, splitPhoneForForm } from '../services/phoneNormalization';

const countryCodes = [
  ['مصر', '+20'], ['السعودية', '+966'], ['الإمارات', '+971'], ['الكويت', '+965'],
  ['قطر', '+974'], ['البحرين', '+973'], ['الأردن', '+962'], ['المغرب', '+212'],
  ['تونس', '+216'], ['عمان', '+968'], ['العراق', '+964'], ['ليبيا', '+218'],
  ['فلسطين', '+970'], ['السودان', '+249'], ['لبنان', '+961'], ['الجزائر', '+213'],
  ['دولة أخرى', '+00']
];

function readSharingConsent(sessionId: string): boolean {
  try {
    return sessionStorage.getItem(`bik-sharing-consent:${sessionId}`) === 'true';
  } catch {
    return false;
  }
}

export default function LeadGate() {
  const navigate = useNavigate();
  const { sessionId, report, userName, companyName, whatsapp, setField, questionHistory } = useDiagnosticStore();
  const initialPhone = splitPhoneForForm(whatsapp || '', countryCodes.map(([, dial]) => dial));
  const [name, setName] = useState(userName || '');
  const [business, setBusiness] = useState(companyName || '');
  const [code, setCode] = useState(initialPhone.dialCode);
  const [digits, setDigits] = useState(initialPhone.nationalNumber);
  const [hasExistingConsent, setHasExistingConsent] = useState(() => readSharingConsent(sessionId));
  const [consent, setConsent] = useState(() => readSharingConsent(sessionId));
  const [error, setError] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const companyInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const invalidPhone = Boolean(error && name.trim() && business.trim() && !normalizePhoneNumber(code, digits));

  useEffect(() => {
    if (!report) navigate('/processing', { replace: true });
  }, [report, navigate]);

  if (!report?.dual_layer) {
    return <main className="min-h-[100dvh] grid place-items-center bg-[var(--bg)] p-6" dir="rtl"><Paragraph role="status">تجري استعادة المعاينة التشخيصية…</Paragraph></main>;
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !business.trim()) {
      (!name.trim() ? nameInput : companyInput).current?.focus();
      return setError('أكمل الاسم واسم النشاط للمتابعة.');
    }
    const fullWhatsapp = normalizePhoneNumber(code, digits);
    if (!fullWhatsapp) {
      phoneInput.current?.focus();
      return setError(code === '+00'
      ? 'اختر رمز الدولة، أو أدخل الرقم الدولي كاملاً مع علامة +.'
        : 'أدخل رقم واتساب صحيحاً من 7 إلى 15 رقماً.');
    }
    if (!consent) return setError('يلزم تأكيد موافقتك الصريحة قبل تجهيز مشاركة التقرير.');
    // بعد اكتمال الإرسال لا تُعاد الموافقة ولا تُكتب أي نسخ جديدة: علامة الاكتمال هي إثبات
    // النهاية، والتحليل الكامل يُفتح منها مباشرة، فلا تعود أي نسخة إلى التخزين بعد المحو.
    try {
      if (isTransferDone(sessionStorage, sessionId, buildWhatsAppReportParts(report.dual_layer?.consultantDossier?.full_dossier_text || '', sessionId))) {
        navigate('/report', { replace: true });
        return;
      }
    } catch { /* فحص احترازي: من تعذّره نكمل المسار الأصلي */ }
    const current = useDiagnosticStore.getState();
    const identityChanged = current.userName !== name.trim()
      || current.companyName !== business.trim()
      || current.whatsapp !== fullWhatsapp;
    try {
      sessionStorage.setItem(`bik-sharing-consent:${sessionId}`, 'true');
      if (identityChanged) {
        sessionStorage.removeItem(`bik-transfer-acks:${sessionId}`);
        sessionStorage.removeItem(`bik-report-unlocked:${sessionId}`);
      }
    } catch {
      setError('تعذر حفظ الموافقة في جلسة المتصفح. أعد المحاولة مع إتاحة تخزين الجلسة.');
      return;
    }
    setHasExistingConsent(true);
    let nextReport = report;
    if (identityChanged) {
      const { u30: _reflectiveOnly, ...scoredAnswers } = current.universalAnswers || {};
      const dualLayer = buildDualLayerReport({
        review: current.review,
        scoreResult: {
          overall: report.health_score,
          overallScore: report.health_score,
          overallCoverage: report.coverage ?? current.overallCoverage ?? 0,
          overallConfidence: report.confidence || current.overallConfidence || 'متوسط',
          axisScores: current.axisScores || {},
          axisDetails: current.axisDetails || {},
          topStrengths: report.evidence?.filter(item => item.signal === 'positive') || [],
          topWeaknesses: report.evidence?.filter(item => item.signal === 'negative') || [],
          dataGaps: current.dataGaps || [],
          financialImpact: report.financial_impact || { isComputable: false, metrics: {}, currency: 'EGP', scenarios: [] },
          diagnosticFindings: report.diagnostic_findings || {},
          engineMetadata: report.engine_metadata || {}
        } as any,
        companyData: { userName: name.trim(), companyName: business.trim(), sectorL1: current.sectorL1, sectorL2: current.sectorL2, whatsapp: fullWhatsapp },
        intakeAnswers: current.intakeAnswers || {},
        universalAnswers: scoredAnswers,
        sectorAnswers: current.sectorAnswers || {},
        baseReport: report,
        questionHistory: current.questionHistory,
        sessionId,
        diagnosticDepth: current.diagnosticDepth
      });
      nextReport = { ...report, dual_layer: dualLayer };
    }
    setField('report', nextReport);
    setField('userName', name.trim());
    setField('companyName', business.trim());
    setField('whatsapp', fullWhatsapp);
    navigate('/report-transfer');
  };

  return (
    <main className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] pb-16" dir="rtl" lang="ar">
      <header className="border-b border-[var(--border-input)] bg-[var(--raised)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <span className="font-display text-xl font-bold">BIK <span className="text-[var(--link)]">/</span> قراءة أولية</span>
          <span className="text-sm text-[var(--text-2)]">الخطوة الأخيرة قبل المشاركة الاختيارية</span>
        </div>
      </header>
      <div className="r1-work space-y-5 py-8 md:py-12">
        <button type="button" onClick={() => navigate('/questionnaire')} className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-2)] hover:text-[var(--text)]" data-testid="back-to-questionnaire"><ArrowRight size={16} /> رجوع لتعديل إجاباتي</button>
        <div className="max-w-2xl">
          <Paragraph className="text-xs font-bold text-[var(--text-2)]">معاينة قبل القرار</Paragraph>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight md:text-4xl">تشخيصك جاهز. بقيت خطوة واحدة لفتحه</h1>
          <Paragraph className="mt-3 leading-8 text-[var(--text-2)]">ما رأيته حتى الآن هو غرفة الانتظار، والتقرير الكامل ينتظر خلف الباب: الأصل الجذري للمشكلة، وكلفة الوضع الحالي بحسب أرقامك، وأول خطوة تستحق أن تُدار. وهو تقرير لا يُستعار: يبقى لديك في محادثة واتساب، ترجع إليه كلما تحركت شركتك. وفي مكالمتكما، يقرأه أ/ أحمد قبل المكالمة، فيمضي وقتك كله في شركتك لا في التعارف.</Paragraph>
        </div>
        <LockedPreview
          questionCount={(questionHistory || []).filter(entry => entry.status === 'answered' || entry.status === 'skipped').length}
          axisCount={Object.keys(DIAGNOSTIC_DIMENSIONS).length}
        />
        <section className="rounded-[12px] bg-[var(--raised)] p-5 md:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 shrink-0 text-[var(--text-2)]" size={23} />
            <div>
              <h2 className="font-display text-2xl font-bold">خطوتك الأخيرة: بيانات تفتح الباب</h2>
              <Paragraph className="mt-2 text-sm leading-7 text-[var(--text-2)]">هذه البيانات تبقى في متصفحك ولا يستقبلها خادم BIK؛ وتُضاف إلى رسالة واتساب التي ترسلها أنت إلى أ/ أحمد.</Paragraph>
            </div>
          </div>
          <div className="mt-5 rounded-lg bg-[var(--sunk)] p-4">
            <Paragraph className="text-sm font-bold text-[var(--text)]">كيف تعمل الخطوة</Paragraph>
            <ol className="mt-2 space-y-2 text-sm leading-7 text-[var(--text-2)]">
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--cta-2)] text-[11px] font-bold text-[var(--text-2)]" aria-hidden="true">1</span>تُجهَّز أجزاء تقريرك، جاهزة للإرسال من جهازك أنت لا من هنا.</li>
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--cta-2)] text-[11px] font-bold text-[var(--text-2)]" aria-hidden="true">2</span>تفتح واتساب وترسلها بنفسك إلى أ/ أحمد، جزءاً جزءاً.</li>
              <li className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--cta-2)] text-[11px] font-bold text-[var(--text-2)]" aria-hidden="true">3</span>حين يكتمل الإرسال يُفتح لك التحليل الكامل على المنصة.</li>
            </ol>
          </div>
          <form onSubmit={submit} className="mt-7 space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-semibold">الاسم
                <input ref={nameInput} aria-invalid={Boolean(error && !name.trim())} aria-describedby={error && !name.trim() ? "lead-error" : undefined} required autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="mt-2 w-full rounded-lg border border-[var(--border-input)] bg-white px-4 py-3 font-normal focus:border-[var(--border-input)]" />
              </label>
              <label className="block text-sm font-semibold">اسم الشركة أو النشاط
                <input ref={companyInput} aria-invalid={Boolean(error && !business.trim())} aria-describedby={error && !business.trim() ? "lead-error" : undefined} required value={business} onChange={e => setBusiness(e.target.value)} className="mt-2 w-full rounded-lg border border-[var(--border-input)] bg-white px-4 py-3 font-normal focus:border-[var(--border-input)]" />
              </label>
            </div>
            <label className="block text-sm font-semibold">رقم واتساب
              <span className="mt-2 flex gap-2">
                <select aria-label="رمز الدولة" value={code} onChange={e => { setCode(e.target.value); setDigits(current => sanitizeNationalInput(e.target.value, current)); }} className="max-w-[48%] rounded-lg border border-[var(--border-input)] bg-white px-3 py-3 text-sm">
                  {countryCodes.map(([country, dial]) => <option key={dial} value={dial}>{country} ({dial})</option>)}
                </select>
                <input ref={phoneInput} aria-invalid={invalidPhone} aria-describedby={invalidPhone ? "lead-error" : undefined} aria-label="رقم الهاتف" required inputMode="tel" autoComplete="tel-national" dir="ltr" value={digits}  onChange={e => setDigits(sanitizeNationalInput(code, e.target.value))} placeholder={NATIONAL_NUMBER_EXAMPLES[code] || '+4412345678'} className="min-w-0 flex-1 rounded-lg border border-[var(--border-input)] bg-white px-4 py-3 text-left font-mono font-normal" />
              </span>
              <span className="mt-1.5 block text-xs font-normal text-[var(--text-2)]">{code === '+00' ? 'اكتب الرقم الدولي كاملاً مع علامة +.' : 'اكتب الرقم بدون الصفر الأول.'}</span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-input)] bg-[var(--sunk)] p-4 text-sm leading-7">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--cta)]" />
              <span><SentenceText>أوافق صراحةً على تجهيز التقرير وإتاحة فتح أجزائه في واتساب كي أشاركها بنفسي مع المستشار. أفهم أن فتح واتساب لا يرسل الرسالة تلقائياً، وأن BIK لا يؤكد الإرسال أو الاستلام.</SentenceText></span>
            </label>
            <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-[var(--text-2)]">
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">سياسة الخصوصية</a>
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">الشروط</a>
            </div>
            {error && <Paragraph id="lead-error" role="alert" className="text-sm font-semibold text-[var(--text)]">{error}</Paragraph>}
              <button type="submit" disabled={!consent} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--cta)] px-5 py-4 font-bold text-white transition hover:bg-[var(--cta-hover)] disabled:cursor-not-allowed disabled:opacity-50 md:w-auto">
              {hasExistingConsent ? 'متابعة الجزء الذي توقفت عنده' : 'متابعة إلى تجهيز التقرير'} <ArrowLeft size={18} />
            </button>
          </form>
          <p className="mt-5 flex items-start gap-2 border-t border-[var(--border-input)] pt-4 text-xs leading-6 text-[var(--text-2)]">
            <LockKeyhole size={14} className="mt-1 shrink-0" />
            <span><SentenceText>تبقى إجاباتك في متصفحك أثناء الجلسة وتُمحى بإغلاق الصفحة، وما تُرسله يبقى في محادثة واتساب بينك وبين أحمد. لا تُرسل أرقام حسابات بنكية أو بيانات بطاقات.</SentenceText></span>
          </p>
        </section>
      </div>
    </main>
  );
}
