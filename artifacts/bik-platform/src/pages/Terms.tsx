import React from 'react';
import LegalPage from '../components/LegalPage';
import { BIK_OFFERS } from '../config/appConfig';
import { OFFER_PAYMENT_TERMS } from '../copy/offerPayments';

const sections = [
  ['طبيعة التقرير:', 'قراءة أولية مبنية على إجاباتك، وليست استشارة مهنية ولا حكماً على شركتك. الأرقام التقديرية استرشادية وتعتمد على ما أدخلته.'],
  ['العروض والأسعار:', 'الأسعار بالدولار الأمريكي كما تظهر في البطاقات. المكالمة التمهيدية المجانية جزء من العرض: 15 دقيقة، و40 دقيقة في العرض التنفيذي.'],
  ['الدفع:', `${BIK_OFFERS.executiveProject.name}: ${OFFER_PAYMENT_TERMS.executiveProject} ${BIK_OFFERS.monthlyRetainer.name}: ${OFFER_PAYMENT_TERMS.monthlyRetainer} ${BIK_OFFERS.focusedWeek.name}: ${OFFER_PAYMENT_TERMS.focusedWeek}`],
  ['الاسترداد:', 'يُرد المبلغ إذا كان تقييمك لاستشارتنا أو عملنا أقل من 85%، أو إذا لم يتم العمل. يُخصم رسم إداري فقط، ولا يُخصم أي مبلغ مقابل العمل. نناقش معك ما لم يعجبك ونعالجه كاملاً.'],
  ['التعاقد:', 'يتم الاتفاق شفهياً أو كتابياً، ونُعدّ لك عقداً إلكترونياً موقعاً إذا طلبته. الجهة المتعاقدة: BIK Business Solutions.'],
  ['هدف العائد:', 'في العرض التنفيذي هدف عائد عشرة أضعاف الأتعاب يُقاس من مستنداتك المالية قبل العمل وبعده. هو هدف نعمل عليه لا ضمان نتيجة.'],
  ['السرية:', 'لا نكشف أسرار عميل لعميل آخر مهما كان المقابل.'],
] as const;

export default function Terms() {
  return <LegalPage title="الشروط" sections={sections} />;
}
