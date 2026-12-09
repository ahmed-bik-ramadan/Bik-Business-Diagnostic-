import { Paragraph } from '../components/SentenceText';
import React, { useEffect, useRef } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { BIK_OFFERS, buildConsultantWhatsAppUrl } from '../config/appConfig';
import { isPaymentOfferKey, offerPaymentPrices, paymentConfig } from '../config/paymentConfig';
import { track } from '../services/track';
import { OFFER_PAYMENT_TERMS } from '../copy/offerPayments';

export default function OfferSummary() {
  const { offerKey } = useParams();
  const openedKey = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (isPaymentOfferKey(offerKey) && openedKey.current !== offerKey) {
      openedKey.current = offerKey;
      track('summary_opened', offerKey);
      window.scrollTo(0, 0);
    }
  }, [offerKey]);

  if (!isPaymentOfferKey(offerKey)) return <Navigate to="/" replace />;

  const offer = BIK_OFFERS[offerKey];
  const payment = paymentConfig[offerPaymentPrices[offerKey]];
  const whatsapp = buildConsultantWhatsAppUrl({
    customMessage: `مرحباً أستاذ أحمد، أرغب في مناقشة «${offer.name}» (${offer.price}) قبل دفع المقدم.`,
  }).url;

  return (
    <main className="r1-reading min-h-screen py-12 md:py-20" dir="rtl">
      <div className="r1-offer rounded-[12px] p-5 md:p-8">
        <h1 className="font-display text-2xl font-bold leading-relaxed md:text-3xl">
          {offer.name} — <bdi className="text-[var(--offer-price)]" dir="ltr">{offer.price}</bdi>
        </h1>
        <div className="mt-5 space-y-3 leading-8 text-[var(--offer-text-2)]">
          <Paragraph data-testid="summary-payment-terms">{OFFER_PAYMENT_TERMS[offerKey]}</Paragraph>
          {!payment && <Paragraph>نبدأ بمكالمة 40 دقيقة نتفق فيها على النطاق.</Paragraph>}
          <Paragraph>ما يحدث بعد الدفع: تُرسل إيصال الدفع إلى أحمد عبر واتساب، ثم نحدد موعد البدء معك.</Paragraph>
          <Paragraph>الاسترداد: يُرد المبلغ إذا كان تقييمك أقل من 85% أو لم يتم العمل، مع خصم رسم إداري فقط.</Paragraph>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {payment?.url && (
            <a href={payment.url} target="_blank" rel="noopener noreferrer" onClick={() => track('pay_clicked', offerKey)}
              className="r1-button r1-offer-button min-h-12">
              الدفع
            </a>
          )}
          <a href={whatsapp} target="_blank" rel="noopener noreferrer"
            className="r1-button r1-offer-button min-h-12">
            راسل أحمد أولاً
          </a>
        </div>
      </div>
    </main>
  );
}
