import React, { useEffect, useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, RefreshCw } from 'lucide-react';
import { useDiagnosticStore } from '../store/diagnosticStore';
import { generateDiagnosticReport } from '../services/diagnose';
import { processingReviewRedirect } from '../services/reviewContent';
import { computeDeterministicScore } from '../services/deterministicScoring';

const ProcessingLogo = lazy(() => import('../components/processing/ProcessingLogo'));
const MINIMUM_MS = 6000;
const PROGRESS_INTERVAL_MS = 50;
const DONE_TRANSITION_MS = 200;
const STAGES = [
  'قراءة إجاباتك',
  'حساب المحاور الستة',
  'ربط الأعراض بالأولويات',
  'تجهيز المعاينة'
];

type ProcessingState =
  | { status: 'loading'; progress: number }
  | { status: 'error'; message: string }
  | { status: 'done' };

const Processing: React.FC = () => {
  const navigate = useNavigate();
  const [state, setState] = useState<ProcessingState>({ status: 'loading', progress: 0 });
  const { status } = state;

  useEffect(() => {
    if (status === 'done') {
      const timer = setTimeout(() => navigate('/lead-gate', { replace: true }), DONE_TRANSITION_MS);
      return () => clearTimeout(timer);
    }
    if (status !== 'loading') return;

    const store = useDiagnosticStore.getState();
    const redirect = processingReviewRedirect(store);
    if (redirect) {
      navigate(redirect, { replace: true });
      return;
    }

    let active = true;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = performance.now();
    let progressLimit = 24;
    const progressTimer = setInterval(() => {
      const progress = Math.min(progressLimit, Math.floor((performance.now() - startedAt) / MINIMUM_MS * 100));
      setState(previous => previous.status === 'loading' && previous.progress !== progress
        ? { status: 'loading', progress } : previous);
    }, PROGRESS_INTERVAL_MS);

    async function runAnalysis() {
      try {
        store.markUnansweredQuestions?.();
        const current = useDiagnosticStore.getState();
        progressLimit = 49;
        const scores = computeDeterministicScore(
          Object.fromEntries(Object.entries(current.universalAnswers || {}).filter(([id]) => id !== 'u30')),
          current.intakeAnswers
        );
        progressLimit = 74;
        const report = await generateDiagnosticReport(current);
        if (!active) return;
        if (!report || !Number.isFinite(report.health_score)) {
          throw new Error('لا تتوافر نتيجة تشخيص صالحة للعرض.');
        }
        progressLimit = 99;

        const remaining = MINIMUM_MS - (performance.now() - startedAt);
        if (remaining > 0) await new Promise<void>(resolve => { finishTimer = setTimeout(resolve, remaining); });
        if (!active) return;

        const { setField } = current;
        setField('report', report);
        setField('instantScore', scores.overallComputed === false ? null : scores.overall);
        setField('axisScores', scores.axisScores);
        setField('axisDetails', scores.axisDetails);
        setField('overallConfidence', scores.overallConfidence);
        setField('overallCoverage', scores.overallCoverage);
        setField('dataGaps', scores.dataGaps);
        setState({ status: 'done' });
      } catch (err) {
        if (active) setState({ status: 'error', message: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء إعداد النتيجة.' });
      }
    }

    void runAnalysis();
    return () => {
      active = false;
      clearInterval(progressTimer);
      clearTimeout(finishTimer);
    };
  }, [status, navigate]);

  const progress = state.status === 'done' ? 100 : state.status === 'loading' ? state.progress : 0;
  const currentStage = Math.floor(progress / (100 / STAGES.length));

  return (
    <main className="theme-dark r1-iridescent flex min-h-[100dvh] items-center justify-center px-5 py-8 text-[var(--text)]">
      <div className="w-full max-w-md" aria-busy={status === 'loading'}>
        {state.status === 'error' ? (
          <div data-testid="processing-error" className="rounded-[12px] bg-[var(--raised)] p-6 text-center md:p-8">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center text-[var(--st-critical)]">
              <AlertCircle size={32} aria-hidden="true" />
            </div>

            <h1 className="mb-3 text-xl font-bold">تعذّر إكمال التحليل</h1>
            <p className="text-[var(--text-2)] text-sm leading-relaxed mb-6">
              تعذّر إكمال التحليل. حاول مرة أخرى، أو تواصل مع المستشار مباشرة.
            </p>

            <button
              type="button"
              onClick={() => setState({ status: 'loading', progress: 0 })}
              className="r1-button r1-button--primary w-full"
            >
              <RefreshCw size={18} aria-hidden="true" />
              <span>حاول مرة أخرى</span>
            </button>

            {state.message && <p role="alert" className="mt-5 text-sm text-[var(--text)] leading-7">{state.message}</p>}
          </div>
        ) : (
          <div className="text-center">
            <div className="r1-processing-frame mx-auto">
              <Suspense fallback={null}><ProcessingLogo durationMs={MINIMUM_MS} /></Suspense>
            </div>
            <div className="mb-5 text-center">
              <h1 id="processing-title" className="text-xl font-bold md:text-2xl">جارٍ حساب القراءة من إجاباتك</h1>
              <p className="mt-3 text-sm leading-7 text-[var(--text-2)]">يعالج محرك BIK داخل المتصفح الإجابات المتاحة لتوليد التقرير؛ ولا تُرسل هذه الإجابات إلى خادم BIK أو نموذج خارجي.</p>
            </div>
            <ol className="mb-6 space-y-3 text-right">
              {STAGES.map((stage, index) => (
                <li key={stage} aria-current={index === currentStage ? 'step' : undefined}
                  className={`flex items-center gap-3 ${index === currentStage ? 'text-[var(--text)] font-bold' : 'text-[var(--text-2)]'}`}>
                  <span className="grid h-6 w-6 place-items-center rounded-[4px] border border-[var(--border-input)]" aria-hidden="true">
                    {index < currentStage && <Check size={16} className="text-[var(--st-stable)]" />}
                  </span>
                  {stage}
                </li>
              ))}
            </ol>
            <div role="progressbar" aria-labelledby="processing-title" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={progress} className="sr-only" />
          </div>
        )}
      </div>
    </main>
  );
};

export default Processing;
