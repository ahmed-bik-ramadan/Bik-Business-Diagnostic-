import { Paragraph } from '../components/SentenceText';
import React, { useState, useEffect } from 'react';
import { WaveSlider } from '../components/design/WaveSlider';
import { ProgressRing } from '../components/design/ScoreRing';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { useDiagnosticStore } from '../store/diagnosticStore';
import { trackEvent, saveProgress } from '../services/supabase';
import { currencyForCountry } from '../services/valueModule/currency';
import { intakeCopy } from '../copy/intakeCopy';
import adminDivisions from '../data/adminDivisions.json';

const CompanyIntake: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { sessionId, companyName, setField, intakeAnswers = {} } = useDiagnosticStore();

  const [form, setForm] = useState({
    firstName: '',
    companyName: companyName || '',
    country: typeof intakeAnswers.country === 'string' ? intakeAnswers.country : '',
    city: typeof intakeAnswers.city === 'string' ? intakeAnswers.city : '',
    companyAge: '',
    founderExperience: '',
    businessMotivation: [] as string[],
    modelsApplied: [] as string[],
    modelSuccessRate: 50,
    breakEven: '',
    breakEvenTime: '',
    roi: '',
    hasDebt: '',
    debtDuration: '',
    debtMonthlyPct: 0,
    fixedCostsPct: 0,
    comp1: '',
    comp2: '',
    comp3: '',
    differentiators: [] as string[],
    geographicScope: ''
  });

  const division = Object.hasOwn(adminDivisions, form.country)
    ? adminDivisions[form.country as keyof typeof adminDivisions]
    : undefined;
  const legacyCity = division && form.city && !division.items.includes(form.city) ? form.city : '';
  const copy = intakeCopy('fusha');
  const noModel = copy.option('planning.model.none');
  const unknownDifference = copy.option('market.difference.unknown');

  useEffect(() => {
    trackEvent(sessionId, 'page_view', { page: 'company_intake' }).catch(console.error);
    window.scrollTo(0, 0);
  }, [sessionId]);

  const updateForm = (field: string, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const toggleMultiSelect = (field: 'businessMotivation' | 'modelsApplied' | 'differentiators', value: string) => {
    setForm(prev => {
      const current = prev[field];
      if (current.includes(value)) {
        return { ...prev, [field]: current.filter(v => v !== value) };
      }
      
      // Handle exclusive options like "لم أطبق أياً من الأعلى"
      if (field === 'modelsApplied') {
        if (value === noModel.value) {
          return { ...prev, [field]: [value] };
        } else if (current.includes(noModel.value)) {
          return { ...prev, [field]: [value] };
        }
      }
      
      return { ...prev, [field]: [...current, value] };
    });
  };

  // Validation logic for reveals
  const isSectionAValid = form.firstName.trim() !== '' && form.companyName.trim() !== '' && form.country !== '' && form.city.trim() !== '';
  const isSectionBValid = isSectionAValid && form.companyAge !== '' && form.founderExperience !== '' && form.businessMotivation.length > 0;
  const isSectionCValid = isSectionBValid && form.modelsApplied.length > 0;
  const isSectionDValid = isSectionCValid && 
    form.breakEven !== '' && (form.breakEven !== 'نعم' || form.breakEvenTime !== '') &&
    form.roi !== '' &&
    form.hasDebt !== '' && (form.hasDebt !== 'نعم' || form.debtDuration !== '');
  const isSectionEValid = isSectionDValid && form.differentiators.length > 0 && form.geographicScope !== '';

  const handleSubmit = async () => {
    if (!isSectionEValid) return;

    setField('userName', form.firstName);
    setField('companyName', form.companyName);
    setField('intakeAnswers', form);
    setField('universalAnswers', {
      ...useDiagnosticStore.getState().universalAnswers,
      u35: currencyForCountry(form.country),
    });
    
    // Attempt saving to backend
    try {
      await saveProgress(sessionId, { intake_answers: form });
    } catch (e) {
      console.error(e); // Proceed even if it fails
    }

    trackEvent(sessionId, 'intake_completed', {}).catch(console.error);
    navigate('/questionnaire');
  };

  return (
    <main className="min-h-screen bg-cream-bg pb-24 rtl font-arabic">
      
      {/* Progress Indicator */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-50 p-4">
        <div className="max-w-3xl mx-auto w-full">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-[var(--text-2)]">الخطوة 2 من 5</span>
            <ProgressRing value={40} label="الخطوة 2 من 5" />
          </div>
        </div>
      </div>

      <div className="r1-work mt-4">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl md:text-3xl font-bold text-text-dark font-display">بيانات شركتك الأساسية</h1>
            <div className="bg-luxury-accent/5 text-luxury-accent px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 border border-luxury-accent/20">
              <Clock size={14} />
              <span>3 دقائق</span>
            </div>
          </div>
          <Paragraph className="text-[var(--text-2)]">هذه المعلومات تُخصِّص التشخيص لواقعك تحديداً</Paragraph>
        </div>

        <div className="space-y-8">

          {/* SECTION A — Identity */}
          <section className="bg-white rounded-[12px] border border-[var(--border-input)] p-6">
            <h2 className="text-xl font-bold text-text-dark mb-2 border-b pb-2 font-display">القسم 1: الهوية الأساسية</h2>
            <Paragraph className="text-xs font-bold text-[var(--text-2)]">لماذا نسأل</Paragraph>
            <Paragraph className="text-sm leading-7 text-slate-500 mb-5">بيانات هذا القسم تصف لمن نتحدث، وتساعد على أن يُقرأ تقريرك بعين نشاطك أنت، لا بعين نشاط عام.</Paragraph>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="intake-firstName" className="block text-sm font-medium text-text-dark mb-1">اسمك الأول <span className="text-[var(--st-critical)]">*</span></label>
                <input id="intake-firstName"
                  type="text" 
                  value={form.firstName} 
                  onChange={(e) => updateForm('firstName', e.target.value)}
                  placeholder="اسمك" 
                  className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  transition-colors text-text-dark"
                />
              </div>
              <div>
                <label htmlFor="intake-companyName" className="block text-sm font-medium text-text-dark mb-1">اسم شركتك أو نشاطك <span className="text-[var(--st-critical)]">*</span></label>
                <input id="intake-companyName"
                  type="text" 
                  value={form.companyName} 
                  onChange={(e) => updateForm('companyName', e.target.value)}
                  className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  transition-colors text-text-dark"
                />
              </div>
              <div>
                <label htmlFor="intake-country" className="block text-sm font-medium text-text-dark mb-1">الدولة <span className="text-[var(--st-critical)]">*</span></label>
                <select
                  id="intake-country"
                  value={form.country}
                  onChange={event => {
                    const country = event.currentTarget.value;
                    setForm(previous => previous.country === country ? previous : { ...previous, country, city: '' });
                  }}
                  className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  transition-colors bg-white text-text-dark"
                >
                  <option value="">اختر الدولة…</option>
                  {[
                    'مصر', 'السعودية', 'الإمارات', 'الكويت', 'قطر', 'البحرين', 'الأردن',
                    'العراق', 'سوريا', 'سلطنة عمان', 'المغرب', 'تونس', 'ليبيا', 'الجزائر', 'أخرى',
                  ].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="intake-city" className="block text-sm font-medium text-text-dark mb-1">{division?.label ?? 'المدينة'} <span className="text-[var(--st-critical)]">*</span></label>
                {division ? (
                  <select
                    id="intake-city"
                    value={form.city}
                    onChange={event => updateForm('city', event.currentTarget.value)}
                    className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  transition-colors bg-white text-text-dark"
                  >
                    <option value="">اختر…</option>
                    {division.items.map(item => <option key={item} value={item}>{item}</option>)}
                    {legacyCity && <option value={legacyCity} disabled>{legacyCity}</option>}
                  </select>
                ) : (
                  <input
                    id="intake-city"
                    type="text"
                    value={form.city}
                    onChange={event => updateForm('city', event.currentTarget.value)}
                    className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  transition-colors text-text-dark"
                  />
                )}
              </div>
            </div>
          </section>

          {/* SECTION B — History */}
          <AnimatePresence>
            {isSectionAValid && (
              <motion.section 
                initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.12 }}
                className="bg-white rounded-[12px] border border-[var(--border-input)] p-6"
              >
                <h2 className="text-xl font-bold text-text-dark mb-2 border-b pb-2 font-display">{copy.text('history.heading')}</h2>
                <Paragraph className="text-xs font-bold text-[var(--text-2)]">{copy.text('history.whyHeading')}</Paragraph>
                <Paragraph className="text-sm leading-7 text-slate-500 mb-5">{copy.text('history.why')}</Paragraph>
                
                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('history.companyAge')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {copy.options('companyAge').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => updateForm('companyAge', value)}
                        aria-pressed={form.companyAge === value}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('history.founderExperience')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {copy.options('founderExperience').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => updateForm('founderExperience', value)}
                        aria-pressed={form.founderExperience === value}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('history.businessMotivation')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="flex flex-wrap gap-2">
                    {copy.options('businessMotivation').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => toggleMultiSelect('businessMotivation', value)}
                        aria-pressed={form.businessMotivation.includes(value)}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* SECTION C — Business Models */}
          <AnimatePresence>
            {isSectionBValid && (
              <motion.section 
                initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.12 }}
                className="bg-white rounded-[12px] border border-[var(--border-input)] p-6"
              >
                <h2 className="text-xl font-bold text-text-dark mb-2 border-b pb-2 font-display">{copy.text('planning.heading')}</h2>
                <Paragraph className="text-xs font-bold text-[var(--text-2)]">{copy.text('planning.whyHeading')}</Paragraph>
                <Paragraph className="text-sm leading-7 text-slate-500 mb-5">{copy.text('planning.why')}</Paragraph>
                
                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('planning.modelsApplied')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {copy.options('modelsApplied').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => toggleMultiSelect('modelsApplied', value)}
                        aria-pressed={form.modelsApplied.includes(value)}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                    <button 
                      type="button"
                      onClick={() => toggleMultiSelect('modelsApplied', noModel.value)}
                      className={`text-start p-3 rounded-lg border-2 text-sm font-medium transition-colors md:col-span-2 cursor-pointer ${form.modelsApplied.includes(noModel.value) ? 'border-slate-400 bg-slate-50 text-slate-700 font-bold' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                    >
                      {noModel.label}
                    </button>
                  </div>
                </div>

                {form.modelsApplied.length > 0 && !form.modelsApplied.includes(noModel.value) && (
                  <motion.div initial={false} animate={{ opacity: 1 }} className="pt-2">
                    <label htmlFor="intake-modelSuccessRate" id="intake-modelSuccessRate-label" className="mb-4 block font-semibold">{copy.text('planning.modelSuccessRate')} <bdi dir="ltr">{form.modelSuccessRate}%</bdi></label>
                    <WaveSlider id="intake-modelSuccessRate" labelledBy="intake-modelSuccessRate-label" min={0} max={100} step={5} unit="%"
                      value={form.modelSuccessRate} onChange={value => updateForm('modelSuccessRate', value)} />
                    <div className="flex justify-between text-xs text-slate-500 mt-1 px-1">
                      <span>{copy.text('planning.successRateMin')}</span>
                      <span>{copy.text('planning.successRateMax')}</span>
                    </div>
                  </motion.div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* SECTION D — Financial Health */}
          <AnimatePresence>
            {isSectionCValid && (
              <motion.section 
                initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.12 }}
                className="bg-white rounded-[12px] border border-[var(--border-input)] p-6"
              >
                <h2 className="text-xl font-bold text-text-dark mb-2 border-b pb-2 font-display">{copy.text('finance.heading')}</h2>
                <Paragraph className="text-xs font-bold text-[var(--text-2)]">{copy.text('finance.whyHeading')}</Paragraph>
                <Paragraph className="text-sm leading-7 text-slate-500 mb-5">{copy.text('finance.why')}</Paragraph>
                
                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('finance.breakEven')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="flex gap-3">
                    {copy.options('breakEven').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => { updateForm('breakEven', value); if(value==='لا بعد') updateForm('breakEvenTime', ''); }}
                        aria-pressed={form.breakEven === value}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {form.breakEven === 'نعم' && (
                  <motion.div initial={false} animate={{ opacity: 1 }} className="mb-6">
                    <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('finance.breakEvenTime')} <span className="text-[var(--st-critical)]">*</span></label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                       {copy.options('breakEvenTime').map(({ value, label }) => (
                        <button 
                          type="button"
                          key={value} onClick={() => updateForm('breakEvenTime', value)}
                          aria-pressed={form.breakEvenTime === value}
                          className="r1-choice"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('finance.roi')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {copy.options('roi').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => updateForm('roi', value)}
                        aria-pressed={form.roi === value}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('finance.hasDebt')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="flex gap-3">
                    {copy.options('hasDebt').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => { updateForm('hasDebt', value); if(value==='لا'){ updateForm('debtDuration',''); updateForm('debtMonthlyPct',0); } }}
                        aria-pressed={form.hasDebt === value}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {form.hasDebt === 'نعم' && (
                  <motion.div initial={false} animate={{ opacity: 1 }} className="mb-6 p-4 bg-slate-50 rounded-lg border border-[var(--border-input)] space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-text-dark mb-2">{copy.text('finance.debtDuration')} <span className="text-[var(--st-critical)]">*</span></label>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                         {copy.options('debtDuration').map(({ value, label }) => (
                          <button 
                            type="button"
                            key={value} onClick={() => updateForm('debtDuration', value)}
                            aria-pressed={form.debtDuration === value}
                            className="r1-choice"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="intake-debtMonthlyPct" id="intake-debtMonthlyPct-label" className="mb-4 block font-semibold">{copy.text('finance.debtMonthlyPct')} <bdi dir="ltr">{form.debtMonthlyPct}%</bdi></label>
                      <WaveSlider id="intake-debtMonthlyPct" labelledBy="intake-debtMonthlyPct-label" min={0} max={60} step={5} unit="%"
                        value={form.debtMonthlyPct} onChange={value => updateForm('debtMonthlyPct', value)} />
                    </div>
                  </motion.div>
                )}

                <div>
                  <label htmlFor="intake-fixedCostsPct" id="intake-fixedCostsPct-label" className="mb-4 block font-semibold">{copy.text('finance.fixedCostsPct')} <bdi dir="ltr">{form.fixedCostsPct}%</bdi></label>
                  <WaveSlider id="intake-fixedCostsPct" labelledBy="intake-fixedCostsPct-label" min={0} max={100} step={5} unit="%"
                    value={form.fixedCostsPct} onChange={value => updateForm('fixedCostsPct', value)} />
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* SECTION E — Competition */}
          <AnimatePresence>
            {isSectionDValid && (
              <motion.section 
                initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.12 }}
                className="bg-white rounded-[12px] border border-[var(--border-input)] p-6"
              >
                <h2 className="text-xl font-bold text-text-dark mb-2 border-b pb-2 font-display">{copy.text('market.heading')}</h2>
                <Paragraph className="text-xs font-bold text-[var(--text-2)]">{copy.text('market.whyHeading')}</Paragraph>
                <Paragraph className="text-sm leading-7 text-slate-500 mb-5">{copy.text('market.why')}</Paragraph>
                
                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-3">{copy.text('market.competitors')}</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input type="text" placeholder={copy.text('market.competitor.first')} value={form.comp1} onChange={(e) => updateForm('comp1', e.target.value)} className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  text-text-dark" />
                    <input type="text" placeholder={copy.text('market.competitor.second')} value={form.comp2} onChange={(e) => updateForm('comp2', e.target.value)} className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  text-text-dark" />
                    <input type="text" placeholder={copy.text('market.competitor.third')} value={form.comp3} onChange={(e) => updateForm('comp3', e.target.value)} className="w-full border border-[var(--border-input)] rounded-lg p-3 focus:border-luxury-accent  text-text-dark" />
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-text-dark mb-3">{copy.text('market.differentiators')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="flex flex-wrap gap-2">
                    {copy.options('differentiators').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => toggleMultiSelect('differentiators', value)}
                        aria-pressed={form.differentiators.includes(value)}
                        className="r1-choice"
                      >
                        {label}
                      </button>
                    ))}
                    <button 
                      type="button"
                      onClick={() => toggleMultiSelect('differentiators', unknownDifference.value)}
                      className={`px-4 py-2 rounded-full border-2 text-sm font-medium transition-colors cursor-pointer ${form.differentiators.includes(unknownDifference.value) ? 'border-slate-400 bg-slate-50 text-slate-700 font-bold' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                    >
                      {unknownDifference.label}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-dark mb-3">{copy.text('market.geographicScope')} <span className="text-[var(--st-critical)]">*</span></label>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    {copy.options('geographicScope').map(({ value, label }) => (
                      <button 
                        type="button"
                        key={value} onClick={() => updateForm('geographicScope', value)}
                        aria-pressed={form.geographicScope === value}
                        className="r1-choice"
                      >
                        {value === copy.option('market.scope.gulfOrAfrica').value ? 'الخليج أو أفريقيا' : label}
                      </button>
                    ))}
                  </div>
                </div>

              </motion.section>
            )}
          </AnimatePresence>

          <div className="pt-4">
            <button 
              type="button"
              onClick={handleSubmit}
              disabled={!isSectionEValid} aria-describedby={!isSectionEValid ? "intake-incomplete" : undefined}
              className={`w-full py-4 rounded-lg text-lg font-bold transition-all
                ${isSectionEValid ? 'bg-luxury-accent text-white hover:bg-luxury-accent-hover cursor-pointer' : 'bg-slate-300 text-slate-500 cursor-not-allowed'}
              `}
            >
              {copy.text('form.submit')}
            </button>
            {!isSectionEValid && (
              <Paragraph id="intake-incomplete" className="mt-3 text-center text-sm text-[var(--text-2)]">{copy.text('form.incomplete')}</Paragraph>
            )}
          </div>

        </div>
      </div>
    </main>
  );
};

export default CompanyIntake;
