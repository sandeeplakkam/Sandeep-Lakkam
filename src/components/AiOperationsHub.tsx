import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { apiFetch, getFreshIdToken } from '../lib/apiClient.ts';
import { checkImageUrlReachable } from '../lib/imageValidator.ts';
import type {
  BriefingVideoRecord,
  ChatMessageRecord,
  ImageValidationResult,
  UserRole,
} from '../types/kaamnear.ts';
import { ValidatedImage } from './ValidatedImage.tsx';

export type HubTab = 'chat' | 'voice' | 'media' | 'blueprint';

interface AiOperationsHubProps {
  activeRole: UserRole;
  initialTab?: HubTab;
  chatMessages: ChatMessageRecord[];
  briefingVideos: BriefingVideoRecord[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

const MODEL_OPTIONS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (General Dispatch)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite (Fast Replies)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Crew Scheduling)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deep Compliance)' },
] as const;

const LEGACY_COMPARISON = [
  {
    feature: 'Strict 5km Geo-Matching',
    chowks: false,
    workindia: false,
    apna: false,
    kaamnear: true,
  },
  {
    feature: 'Pre-Funded Auto-Escrow',
    chowks: false,
    workindia: false,
    apna: false,
    kaamnear: true,
  },
  {
    feature: 'Same-Day UPI Payouts',
    chowks: false,
    workindia: false,
    apna: false,
    kaamnear: true,
  },
  {
    feature: '100m Geofenced Attendance + OTP',
    chowks: false,
    workindia: false,
    apna: false,
    kaamnear: true,
  },
  {
    feature: 'Multi-Channel AI (App / WhatsApp / Voice)',
    chowks: false,
    workindia: false,
    apna: false,
    kaamnear: true,
  },
];

// Float32 [-1, 1] -> 16-bit PCM little-endian base64 (16kHz input for Live API)
function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Base64 raw 16-bit PCM little-endian (24kHz model output) -> Float32Array
function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const output = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    output[i] = view.getInt16(i * 2, true) / 32768;
  }
  return output;
}

export const AiOperationsHub: React.FC<AiOperationsHubProps> = ({
  activeRole,
  initialTab = 'chat',
  chatMessages,
  briefingVideos,
  onRefresh,
  onToast,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab);

  // 1. Operations Chatbot + Search/Maps Grounding state
  const [modelName, setModelName] = useState<string>('gemini-4-hydrogen');
  const [groundingMode, setGroundingMode] = useState<'none' | 'search' | 'maps'>('none');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );

  // 2. Live Voice Dispatch (gemini-3.8-live) state
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ id: number; speaker: 'user' | 'assistant'; text: string }>
  >([]);
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const transcriptIdRef = useRef<number>(1);

  // 3. Site Photo Validator + Photo-to-Video Studio (gemini-omni-1.2-flash) state
  const [testImageUrl, setTestImageUrl] = useState(
    '/src/assets/images/site_construction_bhiwandi_1795499799531.jpg'
  );
  const [probeUrl, setProbeUrl] = useState(
    '/src/assets/images/site_construction_bhiwandi_1795499799531.jpg'
  );
  const [probeResult, setProbeResult] = useState<ImageValidationResult | null>(null);
  const [probing, setProbing] = useState(false);

  const [videoTitle, setVideoTitle] = useState('Morning PPE & Scaffolding Safety Briefing');
  const [videoPrompt, setVideoPrompt] = useState(
    'Slow steady cinematic camera glide across the active commercial construction site in crisp morning daylight, highlighting safety signage, hard-hat zones, and clear walkways.'
  );
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [uploadedPhotoDataUrl, setUploadedPhotoDataUrl] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string>('image/jpeg');
  const [generatingVideo, setGeneratingVideo] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Acquire optional browser geolocation when Maps Grounding is selected
  useEffect(() => {
    if (groundingMode === 'maps' && !userCoords && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {
          // Default to Mumbai BKC coordinates if geolocation permission declined
          setUserCoords({ latitude: 19.0653, longitude: 72.8681 });
        },
        { timeout: 5000 }
      );
    }
  }, [groundingMode, userCoords]);

  const stopLiveVoice = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close();
      outputAudioCtxRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setLiveStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopLiveVoice();
    };
  }, []);

  const startLiveVoice = async () => {
    setLiveError(null);
    setLiveStatus('connecting');

    try {
      const token = await getFreshIdToken();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProtocol}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'init', token, role: activeRole }));
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          ready?: boolean;
          audio?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          interrupted?: boolean;
          error?: string;
          closed?: boolean;
        };

        if (msg.error) {
          setLiveError(msg.error);
          stopLiveVoice();
          return;
        }

        if (msg.ready) {
          setLiveStatus('connected');
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          source.connect(processor);
          processor.connect(inputCtx.destination);
          processor.onaudioprocess = (e) => {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              const pcmBase64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
              wsRef.current.send(JSON.stringify({ audio: pcmBase64 }));
            }
          };
        }

        if (msg.interrupted) {
          activeSourcesRef.current.forEach((s) => {
            try {
              s.stop();
            } catch {
              // ignore
            }
          });
          activeSourcesRef.current = [];
          if (outputAudioCtxRef.current) {
            nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
          }
        }

        if (msg.audio && outputAudioCtxRef.current) {
          const ctx = outputAudioCtxRef.current;
          const samples = pcm16Base64ToFloat32(msg.audio);
          const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
          audioBuffer.getChannelData(0).set(samples);
          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
          source.start(startAt);
          nextStartTimeRef.current = startAt + audioBuffer.duration;
          activeSourcesRef.current.push(source);
          source.onended = () => {
            activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
          };
        }

        if (msg.inputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev,
            { id: transcriptIdRef.current++, speaker: 'user', text: msg.inputTranscript! },
          ]);
        }

        if (msg.outputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev,
            { id: transcriptIdRef.current++, speaker: 'assistant', text: msg.outputTranscript! },
          ]);
        }

        if (msg.closed) {
          stopLiveVoice();
        }
      };

      ws.onerror = () => {
        setLiveError('Live voice WebSocket connection encountered an error.');
        stopLiveVoice();
      };
    } catch (err: unknown) {
      setLiveError(
        err instanceof Error ? err.message : 'Unable to start live voice session.'
      );
      stopLiveVoice();
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = chatInput.trim();
    if (!message || sendingChat) return;
    setSendingChat(true);
    setChatInput('');
    try {
      await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: {
          message,
          modelName,
          groundingMode,
          activeRole,
          latLng: groundingMode === 'maps' ? userCoords ?? { latitude: 19.0653, longitude: 72.8681 } : null,
        },
      });
      await onRefresh();
    } catch (err: unknown) {
      setChatInput(message);
      onToast(err instanceof Error ? err.message : 'Chat request failed.', 'error');
    } finally {
      setSendingChat(false);
    }
  };

  const handleClearChat = async () => {
    try {
      await apiFetch('/api/ai/chat', { method: 'DELETE' });
      await onRefresh();
      onToast('Conversation history cleared.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to clear chat.', 'error');
    }
  };

  const handleRunImageProbe = async (urlToCheck?: string) => {
    const target = (urlToCheck ?? testImageUrl).trim();
    setTestImageUrl(target);
    setProbeUrl(target);
    setProbing(true);
    const res = await checkImageUrlReachable(target, { bypassCache: true });
    setProbeResult(res);
    setProbing(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please upload a valid PNG, JPEG, or WebP site photo.', 'error');
      return;
    }
    setUploadedMime(file.type);
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedPhotoDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleLoadLocalSitePhotoForVideo = async (assetPath: string) => {
    try {
      const res = await fetch(assetPath);
      const blob = await res.blob();
      setUploadedMime(blob.type || 'image/jpeg');
      const reader = new FileReader();
      reader.onloadend = () => setUploadedPhotoDataUrl(String(reader.result || ''));
      reader.readAsDataURL(blob);
    } catch {
      onToast('Unable to load site photo into video studio.', 'error');
    }
  };

  const handleGenerateBriefingVideo = async () => {
    if (!uploadedPhotoDataUrl) {
      onToast('Upload a worksite photo or select one of your verified site photos first.', 'error');
      return;
    }
    setGeneratingVideo(true);
    try {
      const base64 = uploadedPhotoDataUrl.split(',')[1] || '';
      await apiFetch('/api/ai/animate-image', {
        method: 'POST',
        body: {
          title: videoTitle,
          prompt: videoPrompt,
          aspectRatio,
          mimeType: uploadedMime,
          imageBase64: base64,
        },
      });
      await onRefresh();
      onToast('Safety briefing video generated and saved to your library.', 'success');
    } catch (err: unknown) {
      onToast(
        err instanceof Error ? err.message : 'Video generation failed.',
        'error'
      );
    } finally {
      setGeneratingVideo(false);
    }
  };

  const accentBg = activeRole === 'worker' ? 'bg-[#0F7B58]' : 'bg-[#1E2A4A]';

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
        {(
          [
            { id: 'chat', label: 'AI Operations & Grounding' },
            { id: 'voice', label: 'Live Voice Dispatch' },
            { id: 'media', label: 'Image Validator & Video Studio' },
            { id: 'blueprint', label: 'Platform Blueprint' },
          ] as Array<{ id: HubTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id ? `${accentBg} text-white` : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Multi-Turn Operations Chatbot + Search & Maps Grounding */}
      {tab === 'chat' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Operations Assistant · Search &amp; Maps Grounding
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Check live Indian state minimum wage notifications via Google Search or find nearby
                transit hubs and hardware depots via Google Maps.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-md border border-[#E2E8F0]">
                {(
                  [
                    { id: 'none', label: 'Standard' },
                    { id: 'search', label: 'Search' },
                    { id: 'maps', label: 'Maps' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroundingMode(g.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      groundingMode === g.id
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearChat()}
                  className="p-1.5 text-[#64748B] hover:text-red-600 rounded-md border border-[#E2E8F0] cursor-pointer"
                  title="Clear history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="p-5 min-h-[360px] max-h-[480px] overflow-y-auto space-y-4 bg-[#F8F9FB]">
            {chatMessages.length === 0 ? (
              <div className="py-10 text-center space-y-4">
                <div className="text-sm font-semibold text-[#0F172A]">
                  Ask anything about hyperlocal crew dispatch, Maharashtra minimum wages, or nearby
                  worksite landmarks
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    {
                      label: 'Check Maharashtra construction minimum wage',
                      mode: 'search' as const,
                    },
                    {
                      label: 'Find hardware supply stores & bus depots near BKC Mumbai',
                      mode: 'maps' as const,
                    },
                    {
                      label: 'Draft a 15-minute shift onboarding checklist for 5 warehouse loaders',
                      mode: 'none' as const,
                    },
                  ].map((prompt) => (
                    <button
                      key={prompt.label}
                      type="button"
                      onClick={() => {
                        setGroundingMode(prompt.mode);
                        setChatInput(prompt.label);
                      }}
                      className="px-3 py-1.5 text-xs text-[#1E2A4A] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-md cursor-pointer"
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? `${accentBg} text-white`
                        : 'bg-white border border-[#E2E8F0] text-[#0F172A]'
                    }`}
                  >
                    <div
                      className={`text-[11px] mb-1 font-mono ${
                        msg.role === 'user' ? 'text-white/75' : 'text-[#64748B]'
                      }`}
                    >
                      {msg.role === 'user'
                        ? 'You'
                        : `${msg.modelName}${msg.groundingMode !== 'none' ? ` · ${msg.groundingMode} grounded` : ''}`}
                    </div>
                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0.5">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#475569]">
                          Verified Sources
                        </div>
                        <div className="flex flex-col gap-1">
                          {msg.citations.map((c, idx) => (
                            <a
                              key={idx}
                              href={c.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-[#1E2A4A] hover:underline"
                            >
                              {c.source === 'maps' ? (
                                <MapPin className="w-3.5 h-3.5 text-[#0F7B58] shrink-0" />
                              ) : (
                                <Globe className="w-3.5 h-3.5 text-[#1E2A4A] shrink-0" />
                              )}
                              <span className="truncate">{c.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSendChat}
            className="p-4 bg-white border-t border-[#E2E8F0] flex items-center gap-2.5"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                groundingMode === 'maps'
                  ? 'Ask about nearby hardware shops, metro stations, or labour hubs…'
                  : groundingMode === 'search'
                    ? 'Ask for current state minimum wage rates or safety regulations…'
                    : 'Ask the Daily Jobs Operations Assistant…'
              }
              className="flex-1 px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#1E2A4A]"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white ${accentBg} rounded-md disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              {sendingChat ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{sendingChat ? 'Thinking…' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Live Voice Dispatch (gemini-3.8-live WebSocket PCM 16kHz/24kHz) */}
      {tab === 'voice' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Hands-Free Live Voice Dispatch
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Speak directly with Daily Jobs Voice Dispatch in real time to plan shifts, calculate
                escrow totals, or verify check-in protocols.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                liveStatus === 'idle' ? void startLiveVoice() : stopLiveVoice()
              }
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                liveStatus === 'idle'
                  ? accentBg
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {liveStatus === 'connecting' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting Voice…</span>
                </>
              ) : liveStatus === 'connected' ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>End Live Session</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>Start Live Voice Session</span>
                </>
              )}
            </button>
          </div>

          {liveError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
              {liveError}
            </div>
          )}

          <div className="border border-[#E2E8F0] rounded-md bg-[#F8F9FB] p-4 min-h-[260px] max-h-[360px] overflow-y-auto space-y-3">
            {liveTranscripts.length === 0 ? (
              <div className="h-52 flex flex-col items-center justify-center text-center gap-2 text-xs text-[#475569]">
                <Mic className="w-6 h-6 text-[#1E2A4A]" />
                <div className="font-semibold text-[#0F172A]">
                  {liveStatus === 'connected'
                    ? 'Listening — speak your shift requirement or question'
                    : 'Press Start Live Voice Session to connect microphone'}
                </div>
                <p className="max-w-md">
                  Try saying: &ldquo;I need four warehouse loaders tomorrow morning at 8 AM in
                  Andheri East for 700 rupees a day.&rdquo;
                </p>
              </div>
            ) : (
              liveTranscripts.map((entry) => (
                <div
                  key={entry.id}
                  className="text-sm bg-white border border-[#E2E8F0] rounded-md px-3.5 py-2.5"
                >
                  <span
                    className={`text-[11px] font-semibold mr-2 ${
                      entry.speaker === 'user' ? 'text-[#1E2A4A]' : 'text-[#0F7B58]'
                    }`}
                  >
                    {entry.speaker === 'user' ? 'You:' : 'Daily Jobs Voice:'}
                  </span>
                  <span className="text-[#0F172A]">{entry.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Site Photo URL Reachability Validator + Worksite Safety Video Studio */}
      {tab === 'media' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Pre-Render Image URL Reachability Validator */}
          <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Pre-Render Image URL Reachability Gate
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Validates URL syntax, blocks private hosts, probes HTTP status &amp;{' '}
                  <code className="font-mono">image/*</code> MIME headers, and decodes bytes before
                  mounting <code className="font-mono">&lt;img&gt;</code> in the DOM.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0F7B58] shrink-0" />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#0F172A]">
                Image URL to Verify Before Rendering
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={testImageUrl}
                  onChange={(e) => setTestImageUrl(e.target.value)}
                  placeholder="https://example.com/site-photo.jpg or /src/assets/images/..."
                  className="flex-1 px-3 py-2 text-xs font-mono border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#1E2A4A]"
                />
                <button
                  type="button"
                  onClick={() => void handleRunImageProbe()}
                  disabled={probing}
                  className={`px-4 py-2 text-xs font-semibold text-white ${accentBg} rounded-md whitespace-nowrap shrink-0 cursor-pointer`}
                >
                  {probing ? 'Probing…' : 'Validate & Render'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  {
                    label: 'Valid Site Asset',
                    url: '/src/assets/images/site_warehouse_andheri_1795499788381.jpg',
                  },
                  {
                    label: 'Test 404 Broken URL',
                    url: 'https://httpstat.us/404',
                  },
                  {
                    label: 'Test Non-Image HTML',
                    url: 'https://example.com/',
                  },
                  {
                    label: 'Test Blocked Private IP',
                    url: 'http://127.0.0.1/internal.png',
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => void handleRunImageProbe(preset.url)}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#475569] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {probeResult && (
              <div
                className={`p-3.5 rounded-md border text-xs space-y-1.5 ${
                  probeResult.reachable
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {probeResult.reachable ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      <span>Reachable Image Verified — Safe to Mount in DOM</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-600" />
                      <span>Blocked Before DOM Render</span>
                    </>
                  )}
                </div>
                <div className="font-mono tabular-nums text-[11px] text-[#475569] flex flex-wrap gap-x-2">
                  {probeResult.statusCode !== undefined && (
                    <span>HTTP {probeResult.statusCode}</span>
                  )}
                  {probeResult.contentType && <span>· {probeResult.contentType}</span>}
                  {probeResult.dimensions && (
                    <span>
                      · {probeResult.dimensions.width}×{probeResult.dimensions.height}px
                    </span>
                  )}
                  {probeResult.latencyMs !== undefined && (
                    <span>· {probeResult.latencyMs}ms</span>
                  )}
                </div>
                {probeResult.reason && (
                  <div className="text-[11px] text-red-700">{probeResult.reason}</div>
                )}
              </div>
            )}

            <div className="rounded-md overflow-hidden border border-[#E2E8F0]">
              <ValidatedImage
                src={probeUrl}
                alt="Validated preview asset"
                className="w-full h-56 object-cover"
                fallbackLabel="Protected Fallback Container (No Broken <img> Mounted)"
                showDiagnostics
              />
            </div>
          </div>

          {/* Right: Photo-to-Video Safety Briefing Animator (gemini-omni-1.2-flash) */}
          <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Worksite Safety Briefing Video Animator
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Upload any verified worksite photograph to animate a 16:9 or 9:16 onboarding clip
                  using <code className="font-mono">gemini-omni-1.2-flash</code>.
                </p>
              </div>
              <Film className="w-5 h-5 text-[#1E2A4A] shrink-0" />
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E2A4A] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Site Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    void handleLoadLocalSitePhotoForVideo(
                      '/src/assets/images/site_construction_bhiwandi_1795499799531.jpg'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Use BKC Construction Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleLoadLocalSitePhotoForVideo(
                      '/src/assets/images/site_warehouse_andheri_1795499788381.jpg'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Use Andheri Warehouse Photo</span>
                </button>
              </div>

              {uploadedPhotoDataUrl && (
                <img
                  src={uploadedPhotoDataUrl}
                  alt="Starting keyframe for safety briefing"
                  className="w-full h-40 object-cover rounded-md border border-[#E2E8F0]"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Briefing Title
                  </label>
                  <input
                    type="text"
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Aspect Ratio
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-md border border-[#E2E8F0]">
                    {(['16:9', '9:16'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`py-1 text-xs font-mono font-semibold rounded cursor-pointer ${
                          aspectRatio === ratio
                            ? 'bg-[#1E2A4A] text-white'
                            : 'text-[#475569]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Animation Motion Prompt
                </label>
                <textarea
                  rows={3}
                  value={videoPrompt}
                  onChange={(e) => setVideoPrompt(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-md"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleGenerateBriefingVideo()}
                disabled={generatingVideo || !uploadedPhotoDataUrl}
                className={`w-full py-2.5 px-4 text-xs font-semibold text-white ${accentBg} rounded-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer`}
              >
                {generatingVideo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Animating Site Briefing (may take ~1–2 mins)…</span>
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    <span>Generate {aspectRatio} Safety Briefing Video</span>
                  </>
                )}
              </button>
            </div>

            {briefingVideos.length > 0 && (
              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <h3 className="text-xs font-bold text-[#0F172A]">Generated Briefing Library</h3>
                {briefingVideos.map((vid) => (
                  <div
                    key={vid.id}
                    className="border border-[#E2E8F0] rounded-md overflow-hidden bg-[#F8FAFC]"
                  >
                    {vid.videoBase64 && (
                      <video
                        controls
                        className="w-full max-h-60 bg-black"
                        src={`data:${vid.mimeType};base64,${vid.videoBase64}`}
                      />
                    )}
                    <div className="p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#0F172A]">{vid.title}</div>
                        <div className="text-[11px] font-mono text-[#475569]">
                          {vid.aspectRatio} · {vid.mimeType}
                        </div>
                      </div>
                      {vid.videoBase64 && (
                        <a
                          href={`data:${vid.mimeType};base64,${vid.videoBase64}`}
                          download={`daily-jobs-briefing-${vid.id}.mp4`}
                          className="text-xs font-semibold text-[#1E2A4A] hover:underline"
                        >
                          Download MP4
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Hyperlocal Daily Wage Platform Blueprint Reference */}
      {tab === 'blueprint' && (
        <div className="space-y-6">
          {/* Market Opportunity TAM / SAM / SOM (Blueprint Slide 14) */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  A ₹2,43,000 Crore Market Digitised for the First Time
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Driven by 7.2% CAGR in Construction and 4.1% CAGR in Manufacturing · Marketplace
                  take-rate 10%–18%.
                </p>
              </div>
              <a
                href="/assets/aistudio/Hyperlocal_Daily_Wage_Platform_Blueprint_13e439e2.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E2A4A] hover:bg-[#162039] rounded-md whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Open Full Blueprint PDF</span>
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
                <div className="text-xs font-semibold text-[#475569]">
                  TAM · Total Unorganised Daily Wage Market
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                  ₹2,43,000 Cr
                </div>
                <div className="mt-1 text-xs text-[#475569]">
                  8–12M daily unemployed · $500M+ annual lost productivity
                </div>
              </div>
              <div className="p-4 border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
                <div className="text-xs font-semibold text-[#1E2A4A]">
                  SAM · Construction &amp; Manufacturing Focus
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#1E2A4A]">
                  ₹73,440 Cr
                </div>
                <div className="mt-1 text-xs text-[#475569]">
                  Strict 5km hyperlocal fulfillment eliminating unpaid transit
                </div>
              </div>
              <div className="p-4 border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
                <div className="text-xs font-semibold text-[#0F7B58]">
                  SOM · Initial 3-Year Serviceable Market
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0F7B58]">
                  ₹7,344 Cr
                </div>
                <div className="mt-1 text-xs text-[#475569]">
                  Target Workers × Shift Frequency × 10%–18% Take-Rate
                </div>
              </div>
            </div>
          </div>

          {/* Architectural Superiority Over Legacy Networks (Blueprint Slide 13) */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0]">
              <h3 className="text-base font-bold text-[#0F172A]">
                Architectural Superiority Over Legacy Networks
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Legacy networks function merely as job boards; Daily Jobs functions as an end-to-end
                execution and settlement platform.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                    <th className="py-3 px-5">Platform Capability</th>
                    <th className="py-3 px-4 text-center">Physical Labour Chowks</th>
                    <th className="py-3 px-4 text-center">WorkIndia</th>
                    <th className="py-3 px-4 text-center">Apna</th>
                    <th className="py-3 px-5 text-center bg-[#1E2A4A] text-white">
                      Daily Jobs Blueprint
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {LEGACY_COMPARISON.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-3 px-5 font-medium text-[#0F172A]">{row.feature}</td>
                      <td className="py-3 px-4 text-center text-[#94A3B8] font-mono">✕</td>
                      <td className="py-3 px-4 text-center text-[#94A3B8] font-mono">✕</td>
                      <td className="py-3 px-4 text-center text-[#94A3B8] font-mono">✕</td>
                      <td className="py-3 px-5 text-center bg-[#F8FAFC] font-bold text-[#0F7B58]">
                        ✓ Included
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Embedded PDF Reference */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-[#E2E8F0] text-xs font-semibold text-[#0F172A]">
              Embedded Source Blueprint Deck (15 Slides)
            </div>
            <iframe
              src="/assets/aistudio/Hyperlocal_Daily_Wage_Platform_Blueprint_13e439e2.pdf"
              title="Hyperlocal Daily Wage Platform Blueprint PDF"
              className="w-full h-[560px] border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
