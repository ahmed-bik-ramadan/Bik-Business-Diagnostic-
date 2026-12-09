import type { OfferKey } from '../services/offerRecommendation';

export const OFFER_PAYMENT_TERMS = {
  focusedWeek: 'يُدفع دفعة واحدة.',
  monthlyRetainer: 'يُدفع على دفعتين: الأولى عند بدء التعاقد والعمل، والثانية بعد 15 يوماً.',
  executiveProject: 'يُدفع على ثلاث مراحل: الأولى عند بدء العمل، والثانية بعد 15 يوماً، والثالثة بعد استلام التقرير الشهري عما نُفِّذ خلال الشهر استراتيجياً ومالياً.',
} as const satisfies Record<OfferKey, string>;
