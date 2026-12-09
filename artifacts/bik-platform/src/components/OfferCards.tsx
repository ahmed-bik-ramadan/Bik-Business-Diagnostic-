import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BIK_EXECUTIVE_RETURN_TARGET, BIK_OFFERS, BIK_REFUND_POLICY, OFFER_GAP_LINE
} from '../config/appConfig';
import type { OfferKey } from '../services/offerRecommendation';
import type { OfferOutcome } from '../services/offerOutcomes';
import { OFFER_PAYMENT_TERMS } from '../copy/offerPayments';
import { Paragraph, SentenceText } from './SentenceText';

interface OfferCardsProps {
  recommended?: { key: OfferKey; reason?: string };
  outcomes?: OfferOutcome[];
  monthlyWaste?: { amount: number; currency: string } | null;
}

interface OfferCardProps {
  offerKey: OfferKey;
  offer: (typeof BIK_OFFERS)[OfferKey];
  reason?: string;
  outcomes?: OfferOutcome[];
  monthlyLoss?: string | null;
  reportCard?: boolean;
}

export const OFFER_ORDER: readonly OfferKey[] = ['executiveProject', 'monthlyRetainer', 'focusedWeek'];

function lossLine(monthlyWaste: OfferCardsProps['monthlyWaste']): string | null {
  if (!monthlyWaste || !Number.isFinite(monthlyWaste.amount) || monthlyWaste.amount <= 0) return null;
  const amount = Math.round(monthlyWaste.amount).toLocaleString('en-US');
  return `المشكلة تستمر بكلفتها الشهرية حتى تُعالج: قرابة ${amount} ${monthlyWaste.currency} على أرقامك المصرّح بها، تقدير استرشادي.`;
}

export function OfferCard({ offerKey, offer, reason, outcomes, monthlyLoss, reportCard = false }: OfferCardProps) {
  const executive = offerKey === 'executiveProject';
  const recommendation = reason?.trim();
  const surface = 'r1-offer';
  const bodyText = 'text-[var(--offer-text-2)]';
  const accent = 'text-[var(--offer-price)]';
  const buttonColors = 'r1-offer-button';
  const button = `r1-button min-h-12 ${buttonColors}`;
  const Prose = reportCard ? Paragraph : 'p';
  const price = (
    <span className={`mt-2 block text-lg font-bold ${accent}`}>
      <bdi dir="ltr">{offer.price}</bdi>
      {'billingLabel' in offer && <span className="ms-1 text-sm">{offer.billingLabel}</span>}
    </span>
  );

  return (
    <div className={reportCard ? 'r3-offer-slot min-w-0' : 'min-w-0'}>
      <Dialog.Root>
        <article data-offer={offerKey} data-recommended={recommendation ? 'true' : 'false'}
          className={`flex min-w-0 flex-col rounded-[12px] p-5 ${surface}${reportCard ? ' r3-offer-card' : ''}`}>
          {recommendation && <span className={reportCard ? 'r3-offer-badge' : 'mb-3 inline-flex self-start gap-2 text-sm font-semibold text-[var(--offer-text)]'}>الأنسب لوضعك</span>}
          <h3 className="font-bold">{offer.name}</h3>
          {price}
          {reportCard && <Paragraph data-testid="offer-payment-terms" className={`mt-2 text-sm leading-6 ${bodyText}`}>{OFFER_PAYMENT_TERMS[offerKey]}</Paragraph>}
          <Prose className={`mt-3 break-words text-sm leading-7 ${bodyText}`} title={offer.scope}>{offer.scope}</Prose>
          <Prose data-testid="offer-free-call" className={`mt-2 text-sm font-bold leading-6 ${bodyText}`}>
            {`مكالمة تمهيدية مجانية مع أ/ أحمد: ${offer.freeCallMinutes} دقيقة`}
          </Prose>
          {!reportCard && recommendation && <p data-testid="offer-reason" className={`mt-3 text-sm leading-7 ${bodyText}`}>{recommendation}</p>}
          {reportCard ? <div className="mt-auto pt-4">
            <Dialog.Trigger type="button" className={button}>لماذا تناسبك هذه الخدمة</Dialog.Trigger>
          </div> : <Dialog.Trigger type="button" className={`mt-4 self-start ${button}`}>لماذا تناسبك هذه الخدمة</Dialog.Trigger>}
        </article>

        <Dialog.Portal>
          <Dialog.Overlay data-testid="offer-dialog-backdrop" className="r1-dialog-overlay fixed inset-0 z-[100]" />
          <Dialog.Content role="dialog" aria-modal="true" dir="rtl" lang="ar"
            className={`r1-dialog fixed top-1/2 left-1/2 z-[101] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 font-arabic md:p-7 ${surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="text-xl font-bold">{offer.name}</Dialog.Title>
                {price}
              </div>
              <Dialog.Close className={`inline-grid h-11 w-11 shrink-0 place-items-center rounded-lg ${buttonColors}`} aria-label="إغلاق">
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </div>
            {'perDayNote' in offer && offer.perDayNote && <p className={`mt-1 text-xs font-bold leading-6 ${accent}`}>{offer.perDayNote}</p>}
            {reportCard && <Paragraph data-testid="offer-dialog-payment-terms" className={`mt-3 text-sm leading-6 ${bodyText}`}>{OFFER_PAYMENT_TERMS[offerKey]}</Paragraph>}
            <Dialog.Description asChild><Prose className={`mt-4 text-sm leading-7 ${bodyText}`}>{offer.scope}</Prose></Dialog.Description>
            {monthlyLoss && <Prose data-testid="offer-loss" className="mt-3 rounded-lg bg-[var(--sunk)] p-3 text-sm leading-7 text-[var(--text-2)]">{monthlyLoss}</Prose>}
            <ul className={`mt-3 space-y-1.5 text-sm leading-7 ${bodyText}`} data-testid="offer-includes">
              {offer.includes.map(line => <li key={line} className="flex gap-2"><span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-[var(--deco)]" aria-hidden="true" />{reportCard ? <span><SentenceText>{line}</SentenceText></span> : line}</li>)}
            </ul>
            {outcomes && outcomes.length > 0 && (
              <div className="mt-5" data-testid="offer-outcomes">
                <p className={`text-xs font-bold ${accent}`}>أبرز ما تحتاجه حالتك ({outcomes.length})</p>
                <ol className={`mt-2 space-y-2.5 text-sm leading-7 ${bodyText}`}>
                  {outcomes.map(item => (
                    <li key={item.axis} data-axis={item.axis} data-kind={item.kind} className="flex gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--deco)]" aria-hidden="true" />
                      <span><SentenceText>{item.outcome}</SentenceText>{item.basis && <span className="mt-0.5 block text-xs leading-6"><SentenceText>ما ظهر في تشخيصك: {item.basis}</SentenceText></span>}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {outcomes && outcomes.length === 0 && <Prose className={`mt-5 text-xs leading-6 ${bodyText}`} data-testid="offer-outcomes-empty">لم تظهر محاور تحتاج معالجة في إجاباتك. هذا العرض مناسب لاختبار قرار أو فرصة محددة.</Prose>}
            <Prose className={`mt-4 text-sm leading-7 ${bodyText}`}>{BIK_REFUND_POLICY}</Prose>
            <Link to={`/offer-summary/${offerKey}`} className={`mt-5 ${button}`}>اختر هذا العرض</Link>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {!reportCard && executive && <p data-testid="offer-return-target" className="mt-3 px-1 text-sm leading-7 text-[var(--text-2)]">{BIK_EXECUTIVE_RETURN_TARGET}</p>}
    </div>
  );
}

export default function OfferCards({ recommended, outcomes, monthlyWaste }: OfferCardsProps) {
  const monthlyLoss = lossLine(monthlyWaste);
  return (
    <section aria-label="العروض الاستشارية" className="rounded-[12px] bg-[var(--raised)] p-5 md:p-8">
      <p className="text-xs font-bold text-[var(--text-2)]">الخطوة التالية</p>
      <h2 className="mt-1 font-display text-2xl font-bold">ثلاثة عروض استشارية — ابدأ من حيث يناسبك</h2>
      <Paragraph className="mt-2 text-sm leading-7 text-[var(--text-2)]">انظر في تقريرك إلى ميزان القرار، ثم انظر إلى الأسعار. القرار عندها حسابي لا عاطفي.</Paragraph>
      {recommended?.reason?.trim() && <aside className="mt-4 rounded-lg bg-[var(--sunk)] p-3 text-sm leading-7 text-[var(--text-2)]" data-testid="offer-recommendation">
        <Paragraph data-testid="offer-reason">{recommended.reason}</Paragraph>
        <Paragraph className="text-xs">التوصية محسوبة آلياً من نتيجة محاور التشخيص، وليست وعداً بنتيجة. الاختيار لك.</Paragraph>
      </aside>}
      <div className="r3-offer-grid mt-5 grid gap-4 md:grid-cols-3">
        {OFFER_ORDER.map(key => {
          const offer = BIK_OFFERS[key];
          return <OfferCard key={key} offerKey={key} offer={offer}
            reportCard reason={recommended?.key === key ? recommended.reason : undefined} outcomes={outcomes} monthlyLoss={monthlyLoss} />;
        })}
      </div>
      <Paragraph data-testid="offer-return-target" className="mt-3 px-1 text-sm leading-7 text-[var(--text-2)]">{BIK_EXECUTIVE_RETURN_TARGET}</Paragraph>
      <Paragraph className="mt-5 text-sm leading-7 text-[var(--text-2)]" data-testid="offer-gap-line">{OFFER_GAP_LINE}</Paragraph>
    </section>
  );
}
