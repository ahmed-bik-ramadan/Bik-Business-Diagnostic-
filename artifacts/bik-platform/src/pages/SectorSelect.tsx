import { Paragraph } from '../components/SentenceText';
import React, { useState, useEffect, useRef } from 'react';
import { ProgressRing } from '../components/design/ScoreRing';
import { ChoiceRow } from '../components/design/ChoiceRow';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { sectors } from '../data/sectors';
import { useDiagnosticStore } from '../store/diagnosticStore';
import { trackEvent } from '../services/supabase';
import { colloquialSearchItems, normalizeArabic } from '../data/colloquialKeywords';

const SectorSelect: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { sectorL1, setField, sessionId } = useDiagnosticStore();
  const [selectedL1, setSelectedL1] = useState<string>(sectorL1 || '');
  const [searchQuery, setSearchQuery] = useState('');
  const l2ContainerRef = useRef<HTMLDivElement>(null);

  const searchResults = React.useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return [];
    const normalizedQuery = normalizeArabic(trimmed);
    
    // Split query by spaces to allow multi-word matching
    const queryParts = normalizedQuery.split(/\s+/).filter(Boolean);
    if (queryParts.length === 0) return [];

    return colloquialSearchItems.filter(item => {
      const normalizedL2 = normalizeArabic(item.sectorL2);
      const normalizedLabel = normalizeArabic(item.sectorLabel);
      const normalizedKeywords = item.keywords.map(normalizeArabic);

      // A match is when ALL query parts match somewhere in either sectorL2, sectorLabel, or keywords
      return queryParts.every(part => {
        return (
          normalizedL2.includes(part) ||
          normalizedLabel.includes(part) ||
          normalizedKeywords.some(kw => kw.includes(part))
        );
      });
    });
  }, [searchQuery]);

  const handleSearchResultClick = (item: typeof colloquialSearchItems[0]) => {
    // Set selectedL1 in local state
    setSelectedL1(item.sectorL1);
    
    // Update store fields
    setField('sectorL1', item.sectorL1);
    setField('sectorL2', item.sectorL2);
    setField('currentStep', 'intake');
    
    // Track events
    trackEvent(sessionId, 'search_sector_selected', {
      query: searchQuery,
      sector_l1: item.sectorL1,
      sector_l2: item.sectorL2
    }).catch(console.error);

    trackEvent(sessionId, 'sector_l1_selected', { sector_id: item.sectorL1 }).catch(console.error);
    trackEvent(sessionId, 'sector_l2_selected', { 
      sector_l1: item.sectorL1, 
      sector_l2: item.sectorL2 
    }).catch(console.error);
    
    // Clear search query
    setSearchQuery('');
    
    // Navigate directly to diagnostic depth screen
    setTimeout(() => {
      navigate('/diagnostic-depth');
    }, 250);
  };

  const handleL1Select = (sectorId: string) => {
    setSelectedL1(sectorId);
    setField('sectorL1', sectorId);
    setField('sectorL2', ''); // Reset L2 when L1 changes
    trackEvent(sessionId, 'sector_l1_selected', { sector_id: sectorId }).catch(console.error);
    
    // Scroll to L2 options after a short delay
    setTimeout(() => {
      l2ContainerRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, 100);
  };

  const handleL2Select = (subsector: string) => {
    setField('sectorL2', subsector);
    setField('currentStep', 'intake');
    trackEvent(sessionId, 'sector_l2_selected', { 
      sector_l1: selectedL1, 
      sector_l2: subsector 
    }).catch(console.error);
    
    setTimeout(() => {
      navigate('/diagnostic-depth');
    }, 300);
  };

  const selectedSectorObj = sectors.find(s => s.id === selectedL1);

  return (
    <main className="r1-work min-h-screen py-8">
      
      {/* Progress Indicator */}
      <div className="max-w-4xl mx-auto w-full mb-8">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-[var(--text-2)]">الخطوة 1 من 5</span>
          <ProgressRing value={20} label="الخطوة 1 من 5" />
        </div>
      </div>

      <div className="max-w-4xl mx-auto w-full flex-1">
        
        {/* Header */}
        <div className="mb-10 text-center md:text-start">
          <h1 className="text-3xl md:text-4xl font-bold text-text-dark mb-3 font-display">ما قطاع نشاطك؟</h1>
          <Paragraph className="text-[var(--text-2)] text-lg">اختر الأقرب لطبيعة عملك، أو ابحث بالاسم الشائع لمجالك</Paragraph>
        </div>

        {/* Search Input and Results */}
        <div className="relative mb-8 max-w-xl">
          <label htmlFor="sector-search" className="mb-2 block font-semibold">ابحث عن نشاطك</label>
          <div className="relative">
            <input id="sector-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="مثال: ورشة سيارات، صالون نسائي، سوبرماركت، تسويق…"
              className="w-full py-3 ps-11 pe-14"
              dir="rtl"
            />
            <div className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--text-3)]">
              <Search className="h-5 w-5" />
            </div>
            {searchQuery && (
              <button
                type="button" aria-label="مسح البحث" onClick={() => { setSearchQuery(''); document.getElementById('sector-search')?.focus(); }}
                className="absolute end-1 top-1/2 -translate-y-1/2 grid h-11 w-11 place-items-center text-[var(--link)]"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          <AnimatePresence>
            {searchQuery.trim().length > 0 && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="mt-2 rounded-lg bg-[var(--raised)] max-h-[320px] overflow-y-auto"
              >
                {searchResults.length > 0 ? (
                  searchResults.map((item, index) => (
                    <button
                      key={index}
                      onClick={() => handleSearchResultClick(item)}
                      className="w-full text-start p-4 hover:bg-slate-50 flex items-center justify-between transition-colors group cursor-pointer"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-text-dark group-hover:text-luxury-accent transition-colors text-base">
                          {item.sectorL2}
                        </span>
                        <span className="text-xs text-[var(--text-2)] flex items-center gap-1">
                          <span>في قطاع {item.sectorLabel}</span>
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-luxury-accent ms-2 shrink-0">
                        اختر وتابع ←
                      </span>
                    </button>
                  ))
                ) : (
                  <div role="status" className="p-5 text-[var(--text-2)]">
                    <Paragraph className="font-bold mb-1 text-[var(--text-2)]">لم نجد نتائج تطابق «{searchQuery}»</Paragraph>
                    <Paragraph className="text-xs">جرّب البحث بكلمة أبسط، أو اختر من الأقسام المتاحة أدناه</Paragraph>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* L1 Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {sectors.map((sector) => {
            const isSelected = selectedL1 === sector.id;
            return (
              <ChoiceRow
                selected={isSelected}
                aria-label={`اختيار قطاع ${sector.label}`}
                key={sector.id}
                onClick={() => handleL1Select(sector.id)}
                className="min-h-12 p-3"
              >
                <span>{sector.label}</span>
              </ChoiceRow>
            );
          })}
        </div>

        {/* L2 Selection */}
        <AnimatePresence>
          {selectedL1 && selectedSectorObj && (
            <motion.div
              ref={l2ContainerRef}
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.12 }}
              className="overflow-hidden"
            >
              <div className="pt-4 border-t border-[var(--border-input)]">
                <h2 className="text-xl font-bold text-text-dark mb-6 inline-flex items-center gap-2 font-display">
                  حدّد نشاطك:
                </h2>
                
                <div className="grid gap-3">
                  {selectedSectorObj.subsectors.map((subsector, idx) => (
                    <motion.div
                      key={idx}
                      initial={reducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: reducedMotion ? 0 : 0.12 }}
                    >
                      <button
                        onClick={() => handleL2Select(subsector)}
                        className="r1-choice w-full"
                      >
                        {subsector}
                      </button>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
      </div>
    </main>
  );
};

export default SectorSelect;
