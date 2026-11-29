import type { UniversalQuestion } from '../data/universalQuestions';
import type { Dialect } from '../services/dialect';
import saudiBatch from './saudi_universal_batch1.json';

type TextFields = 'question' | 'label' | 'placeholder' | 'unit';
type QuestionText = Partial<Pick<UniversalQuestion, TextFields>>;
type QuestionOverlay = QuestionText & { options?: Record<string, string> };
type QuestionOverlays = Readonly<Record<string, QuestionOverlay>>;
type LocalizableQuestion = Pick<UniversalQuestion, 'id' | 'options'> & QuestionText;

const saudiQuestions: QuestionOverlays = saudiBatch.items;
let saudiSectorQuestions: Promise<QuestionOverlays> | undefined;

export function loadSaudiSectorQuestions(): Promise<QuestionOverlays> {
  return saudiSectorQuestions ??= import('./saudi_sectors.json').then(({ default: batch }) => batch.items);
}

export function localizeQuestion<Question extends LocalizableQuestion>(
  question: Question,
  dialect: Dialect,
  sectorQuestions?: QuestionOverlays,
): Question {
  if (dialect !== 'saudi') return question;
  const overlay = saudiQuestions[question.id] ?? sectorQuestions?.[question.id];
  if (!overlay) return question;

  const { options: optionLabels, ...text } = overlay;
  const localized = { ...question, ...text };
  if (optionLabels && question.options) {
    localized.options = question.options.map(option => ({
      ...option,
      label: optionLabels[option.value] ?? option.label,
    }));
  }
  return localized;
}
