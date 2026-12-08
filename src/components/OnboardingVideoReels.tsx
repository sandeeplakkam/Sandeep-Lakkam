import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useI18n, type SupportedLanguageCode } from '../lib/i18n.tsx';
import { HERO_IMAGES, VISUAL_CATEGORY_CARDS } from '../lib/jobVisuals.ts';
import { ValidatedImage } from './ValidatedImage.tsx';

interface ReelSlide {
  caption: string;
  subline: string;
  imageUrl: string;
}

interface OnboardingReel {
  id: string;
  durationSec: number;
  title: string;
  tag: string;
  voiceScript: string;
  thumbnailUrl: string;
  slides: ReelSlide[];
}

function getLocalizedReels(lang: SupportedLanguageCode): OnboardingReel[] {
  const deliveryImg = VISUAL_CATEGORY_CARDS[0]?.imageUrl || HERO_IMAGES.panIndiaWorkforce;
  const retailImg = VISUAL_CATEGORY_CARDS[2]?.imageUrl || HERO_IMAGES.panIndiaWorkforce;
  const maidImg =
    VISUAL_CATEGORY_CARDS.find((c) => c.category === 'Maid & Home Help')?.imageUrl ||
    HERO_IMAGES.panIndiaWorkforce;
  const salonImg =
    VISUAL_CATEGORY_CARDS.find((c) => c.category === 'Salon & Barber')?.imageUrl ||
    HERO_IMAGES.panIndiaWorkforce;

  if (lang === 'hi') {
    return [
      {
        id: 'part-time-benefits',
        durationSec: 30,
        title: 'पार्ट-टाइम शिफ्ट के फायदे?',
        tag: '30 सेकंड गाइड',
        thumbnailUrl: deliveryImg,
        voiceScript:
          'पार्ट-टाइम और 2 घंटे की शिफ्ट के फायदे: अपने घर से 5 किलोमीटर के अंदर काम चुनें। एक टैप में शिफ्ट लॉक करें और आज ही 200 से 800 रुपये सीधा यूपीआई में पाएं।',
        slides: [
          {
            caption: 'घर से 5 km में आज का काम चुनें',
            subline: '2-घंटे ₹250 · 4-घंटे ₹420 · पूरा दिन ₹650',
            imageUrl: deliveryImg,
          },
          {
            caption: 'इंटरव्यू का इंतजार नहीं — 1 टैप में शिफ्ट लॉक',
            subline: '15 मिनट के अंदर काम शुरू करें',
            imageUrl: retailImg,
          },
          {
            caption: 'काम पूरा होते ही सीधा UPI पेमेंट',
            subline: 'एस्क्रो सुरक्षा से पैसा 100% पक्का',
            imageUrl: salonImg,
          },
        ],
      },
      {
        id: 'geofence-otp',
        durationSec: 30,
        title: '50m GPS क्लॉक-इन और OTP कैसे करें?',
        tag: 'अटेंडेंस नियम',
        thumbnailUrl: retailImg,
        voiceScript:
          'दुकान या साइट के 100 मीटर अंदर पहुंचते ही क्लॉक-इन बटन खुल जाएगा। लाइव सेल्फी लें और अपना 4 अंकों का ओटीपी मैनेजर को बताकर शिफ्ट शुरू करें।',
        slides: [
          {
            caption: 'दुकान के 100m अंदर पहुंचकर Clock In दबाएं',
            subline: 'GPS लोकेशन से आपकी हाजिरी पक्की होती है',
            imageUrl: retailImg,
          },
          {
            caption: 'लाइव सेल्फी और 4-अंक का OTP दें',
            subline: 'मैनेजर OTP डालते ही आपकी शिफ्ट टाइमर शुरू',
            imageUrl: maidImg,
          },
          {
            caption: 'शिफ्ट खत्म — तुरंत बैंक/UPI में पैसा',
            subline: 'कोई नकद झगड़ा या देरी नहीं',
            imageUrl: deliveryImg,
          },
        ],
      },
      {
        id: 'escrow-safety',
        durationSec: 30,
        title: 'एस्क्रो सुरक्षा — आज का पैसा पक्का!',
        tag: 'भुगतान गारंटी',
        thumbnailUrl: maidImg,
        voiceScript:
          'मालिक शिफ्ट से पहले ही पैसा ऐप के सुरक्षित एस्क्रो में जमा करता है। इसलिए कभी बाहर फोन पर नकद डील न करें, ऐप से ही शिफ्ट स्वीकार करें और पूरा वेतन सुरक्षित पाएं।',
        slides: [
          {
            caption: 'मालिक पहले ही पैसा Escrow में लॉक करता है',
            subline: 'काम करने के बाद पैसा रुकने का डर खत्म',
            imageUrl: maidImg,
          },
          {
            caption: 'पेट्रोल व ट्रैवल एडवांस भी ऐप से लें',
            subline: 'शिफ्ट से पहले ₹300 तक तुरंत एडवांस',
            imageUrl: deliveryImg,
          },
          {
            caption: 'रेटिंग बढ़ाएं और हर हफ्ते बोनस जीतें',
            subline: 'टॉप वर्कर को एक्स्ट्रा UPI कैशबैक',
            imageUrl: salonImg,
          },
        ],
      },
    ];
  }

  if (lang === 'te') {
    return [
      {
        id: 'part-time-benefits',
        durationSec: 30,
        title: 'పార్ట్-టైమ్ షిఫ్ట్ లాభాలు ఏమిటి?',
        tag: '30 సెకన్ల వీడియో',
        thumbnailUrl: deliveryImg,
        voiceScript:
          'మీ ఇంటి నుండి 5 కిలోమీటర్ల లోపల 2 గంటల లేదా రోజువారీ షిఫ్ట్ ఎంచుకోండి. ఒక్క ట్యాప్‌తో షిఫ్ట్ లాక్ చేసి ఈరోజే 200 నుండి 800 రూపాయల వరకు నేరుగా యూపీఐలో పొందండి.',
        slides: [
          {
            caption: '5 km లోపల ఈరోజు షిఫ్ట్ ఎంచుకోండి',
            subline: '2-గంటలు ₹250 · 4-గంటలు ₹420 · పూర్తి రోజు ₹650',
            imageUrl: deliveryImg,
          },
          {
            caption: 'HR వేచి ఉండాల్సిన అవసరం లేదు — 1 ట్యాప్ లాక్',
            subline: '15 నిమిషాల్లో పని ప్రారంభించండి',
            imageUrl: retailImg,
          },
          {
            caption: 'షిఫ్ట్ పూర్తి అయిన వెంటనే UPI పేమెంట్',
            subline: 'ఎస్క్రో రక్షణతో 100% సురక్షితం',
            imageUrl: salonImg,
          },
        ],
      },
      {
        id: 'geofence-otp',
        durationSec: 30,
        title: '50m GPS క్లాక్-ఇన్ & 4-అంకెల OTP',
        tag: 'హాజరు గైడ్',
        thumbnailUrl: retailImg,
        voiceScript:
          'షాప్ నుండి 100 మీటర్ల లోపలికి రాగానే క్లాక్-ఇన్ బటన్ ఓపెన్ అవుతుంది. లైవ్ సెల్ఫీ తీసుకొని 4 అంకెల ఓటీపీ మేనేజర్‌కు చెప్పండి.',
        slides: [
          {
            caption: 'సైట్ 100m లోపల GPS Clock In నొక్కండి',
            subline: 'ఖచ్చితమైన హాజరు & సమయ నమోదు',
            imageUrl: retailImg,
          },
          {
            caption: 'లైవ్ సెల్ఫీ + 4 అంకెల OTP షేర్ చేయండి',
            subline: 'మేనేజర్ నిర్ధారించిన వెంటనే షిఫ్ట్ స్టార్ట్',
            imageUrl: maidImg,
          },
          {
            caption: 'పని ముగియగానే తక్షణ UPI జమ',
            subline: 'నగదు ఆలస్యం లేదు',
            imageUrl: deliveryImg,
          },
        ],
      },
      {
        id: 'escrow-safety',
        durationSec: 30,
        title: 'UPI ఎస్క్రో రక్షణ — జీతం 100% గ్యారంటీ',
        tag: 'పేమెంట్ భద్రత',
        thumbnailUrl: maidImg,
        voiceScript:
          'యజమాని ముందుగానే మీ రోజువారీ వేతనాన్ని యాప్ ఎస్క్రోలో జమ చేస్తారు. షిఫ్ట్ పూర్తయిన వెంటనే మీ యూపీఐ ఖాతాలో జమ అవుతుంది.',
        slides: [
          {
            caption: 'ముందుగానే UPI ఎస్క్రోలో వేతనం లాక్',
            subline: 'పేమెంట్ రిస్క్ అస్సలు ఉండదు',
            imageUrl: maidImg,
          },
          {
            caption: 'పెట్రోల్ & ప్రయాణ అడ్వాన్స్ యాప్‌లోనే',
            subline: 'తక్షణ UPI అడ్వాన్స్ సౌకర్యం',
            imageUrl: deliveryImg,
          },
          {
            caption: 'మంచి రేటింగ్‌తో రివార్డ్ బోనస్',
            subline: 'లీడర్‌బోర్డ్‌లో టాప్ రివార్డ్స్',
            imageUrl: salonImg,
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'part-time-benefits',
      durationSec: 30,
      title: 'Part-Time Shift ke Fayde? (Earn ₹200–₹800 Today)',
      tag: '30s Visual Guide',
      thumbnailUrl: deliveryImg,
      voiceScript:
        'Why work 2-hour and 4-hour daily shifts? Pick verified shifts within 5 kilometers of your home, lock in with 1 tap without waiting for HR, and get guaranteed same-day UPI payout straight from escrow.',
      slides: [
        {
          caption: 'Pick 2-Hr or Full-Day Shifts Within 5 km',
          subline: '₹220 for 2 hrs · ₹420 for 4 hrs · ₹650–₹800 full day',
          imageUrl: deliveryImg,
        },
        {
          caption: 'Zero HR Wait — 1-Tap Instant Shift Lock',
          subline: 'Matched and ready to start in under 15 minutes',
          imageUrl: retailImg,
        },
        {
          caption: 'Same-Day Guaranteed UPI Payout',
          subline: 'Employer pre-funds your wage in platform escrow',
          imageUrl: salonImg,
        },
      ],
    },
    {
      id: 'geofence-otp',
      durationSec: 30,
      title: 'How 100m GPS Clock-In & 4-Digit OTP Works',
      tag: 'Attendance Guide',
      thumbnailUrl: retailImg,
      voiceScript:
        'Step 1: Walk inside the 100 meter worksite perimeter to unlock the Clock In button. Step 2: Take a quick live selfie and share your 4-digit check-in OTP with the shop manager. Step 3: Finish your shift and receive instant UPI payout.',
      slides: [
        {
          caption: 'Step 1: Enter 100 m Site GPS Perimeter',
          subline: 'Clock-In unlocks automatically when you arrive on site',
          imageUrl: retailImg,
        },
        {
          caption: 'Step 2: Live Selfie + Share 4-Digit OTP',
          subline: 'Starts your verified paid shift timer immediately',
          imageUrl: maidImg,
        },
        {
          caption: 'Step 3: Instant Escrow Release to Your UPI',
          subline: 'No wage disputes, no waiting until month-end',
          imageUrl: deliveryImg,
        },
      ],
    },
    {
      id: 'escrow-safety',
      durationSec: 30,
      title: 'Pre-Funded Escrow — Zero Unpaid Shift Risk',
      tag: 'Payout Guarantee',
      thumbnailUrl: maidImg,
      voiceScript:
        'Every shift wage is locked upfront in platform UPI escrow before you even leave home. Stay inside the app for 100 percent payment safety, instant petrol advances, and weekly leaderboard rewards.',
      slides: [
        {
          caption: 'Wages Pre-Funded in Platform UPI Escrow',
          subline: 'Employer deposits before your shift starts',
          imageUrl: maidImg,
        },
        {
          caption: 'Instant Petrol & Travel Expense Advance',
          subline: 'Request up to ₹300 before commuting to the worksite',
          imageUrl: deliveryImg,
        },
        {
          caption: 'Earn 5-Star Ratings & Weekly Cash Rewards',
          subline: 'Climb the leaderboard for instant UPI bonuses',
          imageUrl: salonImg,
        },
      ],
    },
  ];
}

interface OnboardingVideoReelsProps {
  onAcceptFirstShift: () => void;
}

export const OnboardingVideoReels: React.FC<OnboardingVideoReelsProps> = ({
  onAcceptFirstShift,
}) => {
  const { lang, speakText } = useI18n();
  const reels = useMemo(() => getLocalizedReels(lang), [lang]);
  const [activeReel, setActiveReel] = useState<OnboardingReel | null>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!activeReel || !playing) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 0.5 >= activeReel.durationSec) {
          setPlaying(false);
          return activeReel.durationSec;
        }
        return prev + 0.5;
      });
    }, 500);
    return () => window.clearInterval(timer);
  }, [activeReel, playing]);

  const openReel = (reel: OnboardingReel) => {
    setActiveReel(reel);
    setElapsedSec(0);
    setPlaying(true);
    if (!muted) {
      speakText(reel.voiceScript);
    }
  };

  const closeReel = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setActiveReel(null);
    setPlaying(false);
  };

  const activeSlideIndex = activeReel
    ? Math.min(
        activeReel.slides.length - 1,
        Math.floor((elapsedSec / activeReel.durationSec) * activeReel.slides.length)
      )
    : 0;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            30-Second Shift Explainers (Audio + Visual)
          </h2>
          <p className="text-xs text-slate-500">
            Watch &amp; listen in your own language — understand payouts, GPS Clock-In &amp; Escrow in 30 seconds
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {reels.map((reel) => (
          <button
            key={reel.id}
            type="button"
            onClick={() => openReel(reel)}
            className="group relative h-36 rounded-2xl overflow-hidden text-left border border-slate-200 cursor-pointer shadow-xs hover:shadow-md transition-all"
          >
            <ValidatedImage
              src={reel.thumbnailUrl}
              alt={reel.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              fallbackLabel={reel.title}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/20" />
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-300">{reel.tag}</span>
              <span className="w-9 h-9 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <Play className="w-4 h-4 fill-slate-900 ml-0.5" aria-hidden="true" />
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-3 text-white">
              <div className="text-sm font-bold leading-snug line-clamp-2">{reel.title}</div>
              <div className="text-[11px] text-white/80 font-mono tabular-nums mt-0.5">
                0:{reel.durationSec} · Tap to play with voice
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Interactive 30-Second Storyboard Reel Modal */}
      {activeReel && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeReel.title}
        >
          <div className="relative w-full max-w-sm h-[580px] max-h-[88vh] rounded-3xl overflow-hidden bg-slate-900 text-white shadow-2xl border border-slate-700 flex flex-col">
            {/* Background Slide Image */}
            <ValidatedImage
              src={activeReel.slides[activeSlideIndex].imageUrl}
              alt={activeReel.slides[activeSlideIndex].caption}
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
              fallbackLabel={activeReel.title}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/70" />

            {/* Top Progress Segments & Controls */}
            <div className="relative z-10 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {activeReel.slides.map((slide, idx) => {
                  const segStart = (idx / activeReel.slides.length) * activeReel.durationSec;
                  const segLen = activeReel.durationSec / activeReel.slides.length;
                  const pct =
                    elapsedSec <= segStart
                      ? 0
                      : elapsedSec >= segStart + segLen
                        ? 100
                        : Math.round(((elapsedSec - segStart) / segLen) * 100);
                  return (
                    <div
                      key={slide.caption}
                      className="h-1 bg-white/30 rounded-full overflow-hidden"
                    >
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-amber-300">{activeReel.tag}</div>
                  <div className="text-sm font-bold truncate">{activeReel.title}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = !muted;
                      setMuted(nextMuted);
                      if (nextMuted) {
                        window.speechSynthesis?.cancel();
                      } else {
                        speakText(activeReel.voiceScript);
                      }
                    }}
                    aria-label={muted ? 'Unmute narration' : 'Mute narration'}
                    className="w-9 h-9 rounded-full bg-black/45 flex items-center justify-center hover:bg-black/65 cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (elapsedSec >= activeReel.durationSec) {
                        setElapsedSec(0);
                        setPlaying(true);
                        if (!muted) speakText(activeReel.voiceScript);
                      } else {
                        setPlaying((p) => !p);
                      }
                    }}
                    aria-label={playing ? 'Pause reel' : 'Play reel'}
                    className="w-9 h-9 rounded-full bg-black/45 flex items-center justify-center hover:bg-black/65 cursor-pointer"
                  >
                    {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={closeReel}
                    aria-label="Close video reel"
                    className="w-9 h-9 rounded-full bg-black/45 flex items-center justify-center hover:bg-black/65 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Captioned Step + 1-Tap CTA */}
            <div className="relative z-10 mt-auto p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="text-xs font-mono tabular-nums text-amber-300">
                  Step {activeSlideIndex + 1} of {activeReel.slides.length} · 0:
                  {String(Math.floor(elapsedSec)).padStart(2, '0')} / 0:{activeReel.durationSec}
                </div>
                <h3 className="text-xl font-bold leading-snug text-white">
                  {activeReel.slides[activeSlideIndex].caption}
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {activeReel.slides[activeSlideIndex].subline}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  closeReel();
                  onAcceptFirstShift();
                }}
                className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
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
