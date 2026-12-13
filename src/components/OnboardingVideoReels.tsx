import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe2, Play, X, Zap } from 'lucide-react';
import { useI18n, type SupportedLanguageCode } from '../lib/i18n.tsx';
import {
  WORKER_POSTER_EN,
  WORKER_POSTER_ESCROW_EN,
  WORKER_POSTER_ESCROW_HI,
  WORKER_POSTER_HI,
  WORKER_POSTER_STEPS_EN,
  WORKER_POSTER_STEPS_HI,
  WORKER_VIDEO_EN_SRC,
  WORKER_VIDEO_HI_SRC,
} from './WorkerExplainerVideos.tsx';

interface OnboardingReel {
  id: string;
  startSec: number;
  title: string;
  subtitle: string;
  tag: string;
  thumbnailEn: string;
  thumbnailHi: string;
}

function getLocalizedReels(lang: SupportedLanguageCode): OnboardingReel[] {
  if (lang === 'hi') {
    return [
      {
        id: 'part-time-benefits',
        startSec: 2.5,
        title: '5 किमी के अंदर आज का काम',
        subtitle: 'घर के पास 2-घंटे, 4-घंटे या पूरे दिन की शिफ्ट चुनें।',
        tag: '0:03 · वीडियो अध्याय',
        thumbnailEn: WORKER_POSTER_EN,
        thumbnailHi: WORKER_POSTER_HI,
      },
      {
        id: 'escrow-safety',
        startSec: 6,
        title: 'काम से पहले पैसा सुरक्षित (UPI Escrow)',
        subtitle: 'मालिक शिफ्ट से पहले ही वेतन सुरक्षित एस्क्रो में लॉक करता है।',
        tag: '0:06 · भुगतान गारंटी',
        thumbnailEn: WORKER_POSTER_ESCROW_EN,
        thumbnailHi: WORKER_POSTER_ESCROW_HI,
      },
      {
        id: 'geofence-otp',
        startSec: 9.5,
        title: 'जाओ। काम करो। पैसा पाओ। (OTP चेक-इन)',
        subtitle: 'साइट पर पहुंचें, 4-अंक का OTP दें और काम के बाद सीधा UPI पाएं।',
        tag: '0:09 · 3-स्टेप प्रक्रिया',
        thumbnailEn: WORKER_POSTER_STEPS_EN,
        thumbnailHi: WORKER_POSTER_STEPS_HI,
      },
    ];
  }

  return [
    {
      id: 'part-time-benefits',
      startSec: 2.5,
      title: 'Work Within 5 km — Earn ₹200–₹800 Today',
      subtitle: 'Pick verified 2-hr, 4-hr, or full-day shifts right near your home.',
      tag: '0:03 · Video Chapter',
      thumbnailEn: WORKER_POSTER_EN,
      thumbnailHi: WORKER_POSTER_HI,
    },
    {
      id: 'escrow-safety',
      startSec: 6,
      title: 'Money Is Safe Before Work (UPI Escrow)',
      subtitle: 'Employer pre-funds your wage in escrow before you leave home.',
      tag: '0:06 · Payout Guarantee',
      thumbnailEn: WORKER_POSTER_ESCROW_EN,
      thumbnailHi: WORKER_POSTER_ESCROW_HI,
    },
    {
      id: 'geofence-otp',
      startSec: 9.5,
      title: 'Go. Work. Get Paid. (GPS + 4-Digit OTP)',
      subtitle: 'Arrive on site, confirm your 4-digit OTP, and receive instant UPI payout.',
      tag: '0:09 · 3-Step Flow',
      thumbnailEn: WORKER_POSTER_STEPS_EN,
      thumbnailHi: WORKER_POSTER_STEPS_HI,
    },
  ];
}

interface OnboardingVideoReelsProps {
  onAcceptFirstShift: () => void;
}

export const OnboardingVideoReels: React.FC<OnboardingVideoReelsProps> = ({
  onAcceptFirstShift,
}) => {
  const { lang } = useI18n();
  const reels = useMemo(() => getLocalizedReels(lang), [lang]);
  const [activeReel, setActiveReel] = useState<OnboardingReel | null>(null);
  const [videoLang, setVideoLang] = useState<'en' | 'hi'>(lang === 'hi' ? 'hi' : 'en');
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setVideoLang(lang === 'hi' ? 'hi' : 'en');
  }, [lang]);

  useEffect(() => {
    if (!activeReel) return;
    const el = modalVideoRef.current;
    if (!el) return;

    const handleLoaded = () => {
      try {
        el.currentTime = activeReel.startSec;
      } catch {
        // Ignore if seek unavailable
      }
      void el.play().catch(() => {
        el.muted = true;
        void el.play().catch(() => {});
      });
    };

    if (el.readyState >= 1) {
      handleLoaded();
    } else {
      el.addEventListener('loadedmetadata', handleLoaded, { once: true });
      return () => el.removeEventListener('loadedmetadata', handleLoaded);
    }
  }, [activeReel, videoLang]);

  const activeVideoSrc = videoLang === 'hi' ? WORKER_VIDEO_HI_SRC : WORKER_VIDEO_EN_SRC;
  const activePoster = activeReel
    ? videoLang === 'hi'
      ? activeReel.thumbnailHi
      : activeReel.thumbnailEn
    : WORKER_POSTER_EN;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Quick Video Chapters (English &amp; हिन्दी Real MP4 Clips)
          </h2>
          <p className="text-xs text-slate-500">
            Tap any chapter to play the exact part of the official Daily Jobs video — 5 km shifts, Escrow safety, or OTP payout
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {reels.map((reel) => {
          const thumb = lang === 'hi' ? reel.thumbnailHi : reel.thumbnailEn;
          return (
            <button
              key={reel.id}
              type="button"
              onClick={() => setActiveReel(reel)}
              className="group relative aspect-video sm:h-40 sm:aspect-auto rounded-2xl overflow-hidden text-left border border-slate-200 bg-[#0B224B] cursor-pointer shadow-xs hover:shadow-md transition-all"
            >
              <img
                src={thumb}
                alt={reel.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-black/50 text-[11px] font-semibold text-amber-300">
                  {reel.tag}
                </span>
                <span className="w-10 h-10 rounded-full bg-amber-400 text-[#0B224B] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                <div className="text-sm font-bold leading-snug line-clamp-2">{reel.title}</div>
                <div className="text-[11px] text-slate-200 mt-0.5 line-clamp-1">
                  {reel.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Real MP4 Video Modal Player */}
      {activeReel && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeReel.title}
        >
          <div className="w-full max-w-2xl rounded-2xl overflow-hidden bg-[#0B224B] text-white shadow-2xl border border-slate-700 flex flex-col">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-300">{activeReel.tag}</div>
                <h3 className="text-sm sm:text-base font-bold truncate">{activeReel.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setVideoLang('en')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer ${
                      videoLang === 'en' ? 'bg-amber-400 text-[#0B224B]' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <Globe2 className="w-3 h-3" aria-hidden="true" />
                    <span>English</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoLang('hi')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      videoLang === 'hi' ? 'bg-amber-400 text-[#0B224B]' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    हिन्दी
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReel(null)}
                  aria-label="Close video player"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative bg-black aspect-video w-full">
              <video
                key={activeVideoSrc}
                ref={modalVideoRef}
                poster={activePoster}
                controls
                playsInline
                preload="auto"
                className="w-full h-full object-contain"
              >
                <source src={activeVideoSrc} type="video/mp4" />
              </video>
            </div>

            <div className="p-4 bg-slate-900/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-200 leading-relaxed">{activeReel.subtitle}</p>
              <button
                type="button"
                onClick={() => {
                  setActiveReel(null);
                  onAcceptFirstShift();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm cursor-pointer shrink-0"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>Lock a Shift Near Me Now</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
