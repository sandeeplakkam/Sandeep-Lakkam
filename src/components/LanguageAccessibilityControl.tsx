import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  Check,
  Contrast,
  Globe,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type SupportedLanguageCode,
  type TextScale,
  useI18n,
} from '../lib/i18n.tsx';

interface LanguageAccessibilityControlProps {
  /** Context summary read aloud when the user clicks "Read Screen Aloud" */
  readAloudContext?: 'employee' | 'employer' | 'landing';
}

export const LanguageAccessibilityControl: React.FC<LanguageAccessibilityControlProps> = ({
  readAloudContext = 'employee',
}) => {
  const {
    lang,
    currentLanguage,
    t,
    setLang,
    textScale,
    setTextScale,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
    isSpeaking,
    speakText,
    stopSpeaking,
  } = useI18n();

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleToggleReadAloud = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    const text =
      readAloudContext === 'employer'
        ? t.readSummaryEmployer
        : readAloudContext === 'landing'
          ? t.readSummaryLanding
          : t.readSummaryEmployee;
    speakText(text);
  };

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        {/* Direct Accessible Language Dropdown */}
        <label className="relative inline-flex items-center">
          <span className="sr-only">{t.chooseLanguageLabel}</span>
          <Globe
            className="w-3.5 h-3.5 text-emerald-700 absolute left-2.5 pointer-events-none"
            aria-hidden="true"
          />
          <select
            aria-label={t.chooseLanguageLabel}
            value={lang}
            onChange={(e) => setLang(e.target.value as SupportedLanguageCode)}
            className="pl-7 pr-6 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer min-h-[36px] transition-colors"
          >
            {SUPPORTED_LANGUAGES.map((opt) => (
              <option key={opt.code} value={opt.code} lang={opt.code}>
                {opt.nativeName} · {opt.englishName}
              </option>
            ))}
          </select>
        </label>

        {/* Quick Listen / Read Aloud Button */}
        <button
          type="button"
          onClick={handleToggleReadAloud}
          aria-pressed={isSpeaking}
          aria-label={isSpeaking ? t.stopReadingBtn : t.readAloudBtn}
          title={isSpeaking ? t.stopReadingBtn : t.readAloudBtn}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
            isSpeaking
              ? 'bg-emerald-700 text-white border-emerald-800'
              : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
          }`}
        >
          {isSpeaking ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isSpeaking ? t.stopReadingBtn : t.listenJob}
          </span>
        </button>

        {/* Full Accessibility & Languages Modal Trigger */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
            highContrast || textScale !== 'normal' || reducedMotion
              ? 'bg-indigo-700 text-white border-indigo-800'
              : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
          }`}
        >
          <Accessibility className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.a11yButtonLabel}</span>
        </button>
      </div>

      {/* Accessible Language & Accessibility Settings Dialog */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-a11y-dialog-title"
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#0F7B58] to-[#1E2A4A] text-white flex items-start justify-between gap-4">
              <div>
                <h2
                  id="lang-a11y-dialog-title"
                  className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2"
                >
                  <Accessibility className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{t.a11yModalTitle}</span>
                </h2>
                <p className="text-xs text-emerald-100 mt-0.5">{t.a11yModalSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.closeLabel}
                className="p-2 rounded-lg text-white/90 hover:text-white hover:bg-white/15 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* 1. 8-Language Indian Grid */}
              <section aria-labelledby="choose-lang-heading" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="choose-lang-heading"
                    className="text-sm font-bold text-slate-900 flex items-center gap-1.5"
                  >
                    <Globe className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>{t.chooseLanguageLabel}</span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    {currentLanguage.nativeName} · {currentLanguage.speechLocale}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SUPPORTED_LANGUAGES.map((opt) => {
                    const active = opt.code === lang;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        lang={opt.code}
                        aria-pressed={active}
                        onClick={() => setLang(opt.code)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer min-h-[58px] flex flex-col justify-between ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-2 ring-emerald-600/25'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-bold">{opt.nativeName}</span>
                          {active && (
                            <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          {opt.englishName} · {opt.regionLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. Text Size Segmented Control */}
              <section aria-labelledby="text-size-heading" className="space-y-2.5">
                <h3
                  id="text-size-heading"
                  className="text-sm font-bold text-slate-900 flex items-center gap-1.5"
                >
                  <Type className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                  <span>{t.textSizeLabel}</span>
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'normal', label: t.textSizeNormal, sample: 'A', pct: '100%' },
                      { id: 'lg', label: t.textSizeLarge, sample: 'A+', pct: '112%' },
                      { id: 'xl', label: t.textSizeExtraLarge, sample: 'A++', pct: '125%' },
                    ] as { id: TextScale; label: string; sample: string; pct: string }[]
                  ).map((item) => {
                    const active = textScale === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTextScale(item.id)}
                        className={`px-3 py-2.5 rounded-xl border text-center cursor-pointer min-h-[48px] transition-colors ${
                          active
                            ? 'bg-indigo-700 text-white border-indigo-800 font-bold'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <div className="text-sm">{item.sample}</div>
                        <div className="text-xs opacity-90">
                          {item.label} ({item.pct})
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. Contrast, Motion & Audio Read-Aloud */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={highContrast}
                  onClick={() => setHighContrast(!highContrast)}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer min-h-[68px] transition-colors flex items-start justify-between gap-3 ${
                    highContrast
                      ? 'bg-slate-950 text-white border-slate-950'
                      : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Contrast className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.highContrastLabel}</span>
                    </div>
                    <p
                      className={`text-[11px] leading-snug ${
                        highContrast ? 'text-slate-200' : 'text-slate-600'
                      }`}
                    >
                      {t.highContrastDesc}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      highContrast ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {highContrast ? t.onLabel : t.offLabel}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={reducedMotion}
                  onClick={() => setReducedMotion(!reducedMotion)}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer min-h-[68px] transition-colors flex items-start justify-between gap-3 ${
                    reducedMotion
                      ? 'bg-indigo-50 text-indigo-950 border-indigo-500'
                      : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0 text-indigo-700" aria-hidden="true" />
                      <span>{t.reducedMotionLabel}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">{t.reducedMotionDesc}</p>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      reducedMotion ? 'text-indigo-700' : 'text-slate-500'
                    }`}
                  >
                    {reducedMotion ? t.onLabel : t.offLabel}
                  </span>
                </button>
              </section>

              {/* 4. Voice Read-Aloud Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleToggleReadAloud}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl cursor-pointer min-h-[44px] transition-colors ${
                    isSpeaking
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {isSpeaking ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {isSpeaking ? t.stopReadingBtn : `${t.readAloudBtn} (${currentLanguage.nativeName})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-5 py-2.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer min-h-[44px]"
                >
                  {t.closeLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
