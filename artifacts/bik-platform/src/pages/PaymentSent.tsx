import { Paragraph } from '../components/SentenceText';
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { BIK_OFFERS, buildConsultantWhatsAppUrl } from '../config/appConfig';
import { isPaymentOfferKey } from '../config/paymentConfig';

export default function PaymentSent() {
  const [params] = useSearchParams();
  const offerKey = params.get('offer');
  const offerName = isPaymentOfferKey(offerKey) ? ` ${BIK_OFFERS[offerKey].name}` : '';
  const whatsapp = buildConsultantWhatsAppUrl({
    customMessage: `أرسلت مقدم عرض${offerName} وأرفقت الإيصال.`,
  }).url;

  return (
    <main className="r1-reading min-h-screen py-12 md:py-20" dir="rtl">
      <div className="rounded-[12px] bg-[var(--raised)] p-5 md:p-8">
        <h1 className="font-display text-2xl font-bold leading-relaxed md:text-3xl">شكراً لك.</h1>
        <Paragraph className="mt-5 leading-8 text-[var(--text-2)]">أرسل إيصال الدفع إلى أحمد عبر واتساب ليؤكد استلامه ويحدد موعد البدء.</Paragraph>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-[var(--cta)] px-4 py-2 font-bold text-white hover:bg-[var(--cta-hover)]">
          أرسل الإيصال
        </a>
      </div>
    </main>
  );
}
