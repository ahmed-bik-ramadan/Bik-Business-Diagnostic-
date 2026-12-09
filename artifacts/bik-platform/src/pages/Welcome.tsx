import { Paragraph } from '../components/SentenceText';
import React, { lazy, Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassIcon } from '../components/design/GlassIcon';
import { platformCopy } from '../copy/platformCopy';
import { useDiagnosticStore, type StartMode } from '../store/diagnosticStore';
import { startSession } from '../services/api';
import { clearBikStorage } from '../services/analysisRecovery';
import { buildWhatsAppReportParts } from '../services/reportTextDelivery';
import { readTransferProgress } from '../services/reportTransferState';

const Faq = lazy(() => import('../components/Faq'));
const WelcomeAxes = lazy(() => import('../components/design/WelcomeAxes'));

function resumeTarget(state: ReturnType<typeof useDiagnosticStore.getState>): string | null {
  try {
    if (state.report?.dual_layer) {
      const dossier = state.report.dual_layer.consultantDossier?.full_dossier_text || '';
      const parts = buildWhatsAppReportParts(dossier, state.sessionId);
      const progress = readTransferProgress(sessionStorage, state.sessionId, parts);
      if (parts.length > 0 && progress.currentIndex === parts.length) return '/report';
      if (sessionStorage.getItem(`bik-sharing-consent:${state.sessionId}`) === 'true') return '/report-transfer';
      return '/lead-gate';
    }
  } catch {
    return state.report ? '/lead-gate' : null;
  }
  const answered = Object.keys(state.universalAnswers || {}).length + Object.keys(state.sectorAnswers || {}).length;
  return answered > 0 ? '/questionnaire' : null;
}

export default function Welcome() {
  const navigate = useNavigate();
  const store = useDiagnosticStore();
  const resume = resumeTarget(store);

  const resetSession = () => {
    try {
      store.reset();
    } finally {
      clearBikStorage('localStorage');
      clearBikStorage('sessionStorage');
    }
  };

  const handleStart = (mode: StartMode) => {
    resetSession();
    store.setField('startMode', mode);
    startSession().then((sessionData) => {
      if (sessionData?.sessionId) useDiagnosticStore.getState().setField('sessionId', sessionData.sessionId);
    }).catch(() => undefined);
    navigate('/sector-select');
  };

  return (
    <main className="r1-iridescent text-[var(--text)]">
      <header className="r1-marketing r1-welcome-header">
        <img className="r1-brand-image" src="/assets/brand/bik-royal-light.webp" width="1536" height="1152" alt="BIK Business Solutions" />
        <span className="r1-brand-line">تشخيص الأعمال ووضوح القرار</span>
        <button type="button" className="r1-button ms-auto" onClick={() => navigate('/consultant')}>تعرّف على المستشار</button>
      </header>

      <div className="r1-marketing r1-welcome-layout">
        <section className="r1-welcome-lead">
          <Paragraph className="r1-eyebrow">تشخيص عملي قبل اتخاذ القرار</Paragraph>
          <h1 className="bik-welcome-title r1-display">قبل أن تصرف أموالك لزيادة المبيعات… اعرف أين تختنق أرباحك.</h1>
          <Paragraph className="mt-4 text-[var(--text-2)]">بإشراف أ/ أحمد رمضان — مستشار تطوير وحلول الأعمال</Paragraph>
          <Paragraph className="mt-4 text-[var(--text-2)]">BIK هي عينك الثالثة؛ ترى ما يغيب عنك وسط انشغالك اليومي: أين تختنق أرباح شركتك، ولماذا، وماذا يكلّفك تجاهل ذلك. ويمكنك إرسال التقرير إلى أ/ أحمد رمضان عبر واتساب لمناقشته في المكالمة.</Paragraph>
          <Paragraph className="my-4 flex items-start gap-2 text-sm text-[var(--text-2)]">
            <GlassIcon symbol="lock" /> تُعالج إجابات التشخيص في متصفحك ولا تُرسل إلى خادم BIK لتوليد التقرير.
          </Paragraph>
          {resume && <button type="button" onClick={() => navigate(resume)} className="r1-button mb-4" data-testid="resume-session">تابع جلستك من حيث توقفت</button>}
          <h2 className="mb-3 font-bold">{platformCopy['start.title']}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <button type="button" data-testid="start-analysis" onClick={() => handleStart('analysis')} className="r1-home-action r1-home-action--primary">
              <span>{platformCopy['start.analysis.title']} <ArrowLeft size={18} aria-hidden="true" /></span>
              <span>{platformCopy['start.analysis.body']}</span>
            </button>
            <button type="button" data-testid="start-crisis" onClick={() => handleStart('crisis')} className="r1-home-action">
              <span>{platformCopy['start.crisis.title']} <ArrowLeft size={18} aria-hidden="true" /></span>
              <span>{platformCopy['start.crisis.body']}</span>
            </button>
          </div>
          <Paragraph className="mt-3 text-sm text-[var(--text-2)]">{platformCopy['start.note']}</Paragraph>
          <Paragraph className="mt-2 text-sm text-[var(--text-2)]">معاينة لأولوياتك، والتقرير الكامل يُجهّز لك نصياً عبر واتساب.</Paragraph>
          <button type="button" className="mt-2 min-h-11 text-sm underline" onClick={() => { resetSession(); window.location.reload(); }}>ابدأ من جديد</button>
        </section>

        <Suspense fallback={<div className="r1-axis-board r1-axis-placeholder" aria-hidden="true" />}>
          <WelcomeAxes />
        </Suspense>
      </div>

      <section className="r1-marketing r1-how">
        <h2>كيف يبدأ التشخيص؟</h2>
        <ol>
          <li><h3>فهم نشاطك</h3><Paragraph>القطاع، المرحلة، نموذج الإيراد والسوق.</Paragraph></li>
          <li><h3>قراءة الإشارات</h3><Paragraph>إجاباتك، الفجوات، وما يحتاج إلى تحقق قبل القرار.</Paragraph></li>
          <li><h3>الحسم مع أ/ أحمد</h3><Paragraph>15 دقيقة مجانية لمناقشة نتيجتك وتحديد الخطوة الأولى المناسبة.</Paragraph></li>
        </ol>
        <Paragraph className="mt-4 text-sm text-[var(--text-2)]">النتيجة إرشادية مبنية على إجاباتك، وليست تدقيقاً مالياً أو وعداً بنتائج مستقبلية.</Paragraph>
        <Paragraph className="mt-2 text-sm text-[var(--text-2)]">تبدأ بمعاينة مفيدة، ثم تقرر إن كنت تريد تجهيز التقرير التفصيلي لمحادثتك مع أ/ أحمد.</Paragraph>
        <Paragraph className="mt-2 text-sm text-[var(--text-2)]">نربط كل استنتاج بالإجابات التي بُني عليها.</Paragraph>
      </section>
      <div className="bik-welcome-faq r1-marketing pb-12">
        <Suspense fallback={null}><Faq group="welcome" /></Suspense>
      </div>
    </main>
  );
}
