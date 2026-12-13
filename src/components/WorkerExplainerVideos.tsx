import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Globe2,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.tsx';

export const WORKER_VIDEO_EN_SRC = '/assets/aistudio/Daily-Jobs-Worker-English_078500df.mp4';
export const WORKER_VIDEO_HI_SRC = '/assets/aistudio/Daily-Jobs-Worker-Hindi_f594b342.mp4';

export const WORKER_POSTER_EN = '/assets/aistudio/poster-worker-en.jpg';
export const WORKER_POSTER_HI = '/assets/aistudio/poster-worker-hi.jpg';
export const WORKER_POSTER_ESCROW_EN = '/assets/aistudio/poster-escrow-en.jpg';
export const WORKER_POSTER_ESCROW_HI = '/assets/aistudio/poster-escrow-hi.jpg';
export const WORKER_POSTER_STEPS_EN = '/assets/aistudio/poster-steps-en.jpg';
export const WORKER_POSTER_STEPS_HI = '/assets/aistudio/poster-steps-hi.jpg';

export interface WorkerExplainerVideosProps {
  compact?: boolean;
  onCtaClick?: () => void;
  ctaLabel?: string;
}

interface ExplainerStep {
  label: string;
  timeSec: number;
  icon: React.ComponentType<{ className?: string }>;
}

interface ExplainerVideoItem {
  id: 'en' | 'hi';
  languageBadge: string;
  title: string;
  subtitle: string;
  src: string;
  poster: string;
  steps: ExplainerStep[];
}

const EXPLAINER_VIDEOS: ExplainerVideoItem[] = [
  {
    id: 'en',
    languageBadge: 'English · 16 sec',
    title: 'How Daily Jobs Works (English)',
    subtitle: 'Need work today? Work within 5 km. Money is safe before work. Go. Work. Get paid.',
    src: WORKER_VIDEO_EN_SRC,
    poster: WORKER_POSTER_EN,
    steps: [
      { label: 'Work within 5 km', timeSec: 3, icon: MapPin },
      { label: 'Money safe before work', timeSec: 6, icon: ShieldCheck },
      { label: '4-digit OTP check-in', timeSec: 9.5, icon: CheckCircle2 },
      { label: 'Go. Work. Get paid.', timeSec: 11, icon: Wallet },
    ],
  },
  {
    id: 'hi',
    languageBadge: 'हिन्दी · 16 सेकंड',
    title: 'Daily Jobs कैसे काम करता है (हिन्दी)',
    subtitle: 'आज काम चाहिए? 5 किमी के अंदर काम। काम से पहले पैसा सुरक्षित। जाओ। काम करो। पैसा पाओ।',
    src: WORKER_VIDEO_HI_SRC,
    poster: WORKER_POSTER_HI,
    steps: [
      { label: '5 किमी के अंदर काम', timeSec: 3, icon: MapPin },
      { label: 'काम से पहले पैसा सुरक्षित', timeSec: 6, icon: ShieldCheck },
      { label: '4-अंक OTP से हाज़िरी', timeSec: 9.5, icon: CheckCircle2 },
      { label: 'जाओ। काम करो। पैसा पाओ।', timeSec: 11, icon: Wallet },
    ],
  },
];

export const WorkerExplainerVideos: React.FC<WorkerExplainerVideosProps> = ({
  compact = false,
  onCtaClick,
  ctaLabel,
}) => {
  const { lang } = useI18n();
  const [playingId, setPlayingId] = useState<'en' | 'hi' | null>(null);
  const [failedIds, setFailedIds] = useState<Record<'en' | 'hi', boolean>>({
    en: false,
    hi: false,
  });
  const videoRefs = useRef<Record<'en' | 'hi', HTMLVideoElement | null>>({
    en: null,
    hi: null,
  });

  const handlePlay = (id: 'en' | 'hi') => {
    const otherId = id === 'en' ? 'hi' : 'en';
    const otherEl = videoRefs.current[otherId];
    if (otherEl && !otherEl.paused) {
      otherEl.pause();
    }
    setPlayingId(id);
  };

  const togglePlay = (id: 'en' | 'hi') => {
    const el = videoRefs.current[id];
    if (!el) return;
    if (!el.paused && !el.ended) {
      el.pause();
      setPlayingId(null);
      return;
    }
    handlePlay(id);
    void el.play().catch(() => {
      // If unmuted autoplay is restricted, retry muted so playback always starts
      el.muted = true;
      void el.play().catch(() => {});
    });
  };

  const seekAndPlay = (id: 'en' | 'hi', timeSec: number) => {
    const el = videoRefs.current[id];
    if (!el) return;
    handlePlay(id);
    try {
      el.currentTime = timeSec;
    } catch {
      // Ignore if metadata not loaded yet
    }
    void el.play().catch(() => {
      el.muted = true;
      void el.play().catch(() => {});
    });
  };

  const retryVideo = (id: 'en' | 'hi') => {
    setFailedIds((prev) => ({ ...prev, [id]: false }));
    const el = videoRefs.current[id];
    if (el) {
      el.load();
    }
  };

  // Put Hindi first if the user switched the app language to Hindi
  const orderedVideos =
    lang === 'hi' ? [EXPLAINER_VIDEOS[1], EXPLAINER_VIDEOS[0]] : EXPLAINER_VIDEOS;

  return (
    <section
      id="explainer-videos"
      aria-label="16-Second How Daily Jobs Works Explainer Videos"
      className={`bg-white border border-slate-200 rounded-2xl shadow-xs ${
        compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
            <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Watch in 16 Seconds · Official English &amp; हिन्दी Explainer Videos</span>
          </div>
          <h2
            className={`${
              compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            } font-extrabold text-slate-900 mt-0.5`}
          >
            See How Daily Jobs Works — Zero Reading Required (आसानी से वीडियो में समझें)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tap play on either video (or tap any step below to jump directly to that part of the video).
          </p>
        </div>
        {onCtaClick && (
          <button
            type="button"
            onClick={onCtaClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>{ctaLabel || 'Find 5 km Shifts Now'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {orderedVideos.map((vid) => {
          const isPreferred =
            (lang === 'hi' && vid.id === 'hi') || (lang !== 'hi' && vid.id === 'en');
          const isPlaying = playingId === vid.id;
          const hasFailed = failedIds[vid.id];

          return (
            <div
              key={vid.id}
              className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                isPlaying
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
                  : isPreferred
                  ? 'border-indigo-300 bg-slate-50/70'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div>
                <div className="relative bg-[#0B224B] aspect-video w-full overflow-hidden group">
                  <video
                    ref={(el) => {
                      videoRefs.current[vid.id] = el;
                    }}
                    poster={vid.poster}
                    controls
                    playsInline
                    preload="metadata"
                    onPlay={() => handlePlay(vid.id)}
                    onPause={() => {
                      if (playingId === vid.id) setPlayingId(null);
                    }}
                    onEnded={() => {
                      if (playingId === vid.id) setPlayingId(null);
                    }}
                    onError={() => {
                      setFailedIds((prev) => ({ ...prev, [vid.id]: true }));
                    }}
                    className="w-full h-full object-contain bg-[#0B224B]"
                    aria-label={vid.title}
                  >
                    <source src={vid.src} type="video/mp4" />
                  </video>

                  {!isPlaying && !hasFailed && (
                    <button
                      type="button"
                      onClick={() => togglePlay(vid.id)}
                      aria-label={`Play ${vid.title}`}
                      className="absolute inset-0 flex items-center justify-center bg-slate-950/25 hover:bg-slate-950/35 transition-colors cursor-pointer"
                    >
                      <span className="w-16 h-16 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0B224B] flex items-center justify-center shadow-xl ring-4 ring-white/30 group-hover:scale-105 transition-transform">
                        <Play className="w-7 h-7 fill-current ml-1" aria-hidden="true" />
                      </span>
                    </button>
                  )}

                  {hasFailed && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-white p-4 text-center">
                      <p className="text-xs font-semibold">Video preview paused while loading.</p>
                      <button
                        type="button"
                        onClick={() => retryVideo(vid.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-[#0B224B] text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reload Video</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-extrabold rounded ${
                          vid.id === 'hi'
                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                            : 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                        }`}
                      >
                        {vid.languageBadge}
                      </span>
                      {isPreferred && (
                        <span className="text-[10px] font-bold text-emerald-700">
                          Recommended
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePlay(vid.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white bg-[#1E2A4A] hover:bg-[#16203A] rounded-lg cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>{vid.id === 'hi' ? 'रोकें' : 'Pause'}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>{vid.id === 'hi' ? 'चलाएं' : 'Play'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{vid.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{vid.subtitle}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {vid.steps.map((step) => {
                      const StepIcon = step.icon;
                      return (
                        <button
                          key={step.label}
                          type="button"
                          onClick={() => seekAndPlay(vid.id, step.timeSec)}
                          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-semibold text-slate-800 text-left cursor-pointer transition-colors"
                        >
                          <StepIcon
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{step.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
