import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Film,
  Headphones,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import type {
  JobListingRecord,
  ShiftWithDetails,
  TrainingMediaType,
  WorkTrainingMaterialRecord,
} from '../types/kaamnear.ts';

interface TrainingMediaHubProps {
  mode: 'employer' | 'worker';
  currentUserUid: string;
  materials: WorkTrainingMaterialRecord[];
  jobs?: JobListingRecord[];
  shifts?: ShiftWithDetails[];
  onRefresh: () => Promise<void>;
}

const MAX_UPLOAD_BYTES = 13 * 1024 * 1024; // 13 MB safe limit under 20MB base64 ceiling

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const TrainingMediaHub: React.FC<TrainingMediaHubProps> = ({
  mode,
  currentUserUid,
  materials,
  jobs = [],
  shifts = [],
  onRefresh,
}) => {
  const [filterType, setFilterType] = useState<'all' | TrainingMediaType>('all');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<TrainingMediaType>('video');
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [selectedShiftId, setSelectedShiftId] = useState<string>('');
  const [languageCode, setLanguageCode] = useState('en');
  const [isRequiredBeforeStart, setIsRequiredBeforeStart] = useState(true);
  const [filePayload, setFilePayload] = useState<{
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    dataUrl: string;
  } | null>(null);

  // Built-in voice recorder for employer audio instructions
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Safe Blob URL viewer for PDF documents (never window.open or dangerouslySetInnerHTML)
  const [activePdf, setActivePdf] = useState<{
    title: string;
    fileName: string;
    blobUrl: string;
  } | null>(null);

  const [uploading, setUploading] = useState(false);
  const [ackLoadingId, setAckLoadingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    return () => {
      if (activePdf?.blobUrl) {
        URL.revokeObjectURL(activePdf.blobUrl);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, [activePdf]);

  const handleOpenPdf = async (mat: WorkTrainingMaterialRecord) => {
    try {
      if (activePdf?.blobUrl) URL.revokeObjectURL(activePdf.blobUrl);
      const res = await fetch(mat.dataUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setActivePdf({ title: mat.title, fileName: mat.fileName, blobUrl });
    } catch {
      setBanner({ tone: 'error', text: 'Could not open PDF document preview.' });
    }
  };

  const handleClosePdf = () => {
    if (activePdf?.blobUrl) URL.revokeObjectURL(activePdf.blobUrl);
    setActivePdf(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBanner(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setBanner({
        tone: 'error',
        text: 'File exceeds 13 MB limit. Please compress or upload a shorter clip/PDF.',
      });
      return;
    }

    const mime = file.type.toLowerCase();
    let inferred: TrainingMediaType = mediaType;
    if (mime.startsWith('video/')) inferred = 'video';
    else if (mime === 'application/pdf') inferred = 'pdf';
    else if (mime.startsWith('audio/')) inferred = 'audio';
    setMediaType(inferred);

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setFilePayload({
          fileName: file.name,
          mimeType: mime || (inferred === 'pdf' ? 'application/pdf' : inferred === 'video' ? 'video/mp4' : 'audio/mpeg'),
          fileSizeBytes: file.size,
          dataUrl: reader.result,
        });
        if (!title.trim()) {
          setTitle(file.name.replace(/\.[^.]+$/, ''));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleVoiceRecord = async () => {
    setBanner(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setBanner({
        tone: 'error',
        text: 'Microphone recording is not supported in this browser. Upload an MP3/WAV audio file instead.',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setMediaType('audio');
            setFilePayload({
              fileName: `work-voice-guide-${Date.now()}.${mimeType.includes('webm') ? 'webm' : 'ogg'}`,
              mimeType,
              fileSizeBytes: blob.size,
              dataUrl: reader.result,
            });
            if (!title.trim()) setTitle('Employer Voice Instructions');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setBanner({
        tone: 'error',
        text: 'Microphone permission denied. You can still upload an audio file (MP3/WAV/M4A).',
      });
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!title.trim() || !filePayload) {
      setBanner({
        tone: 'error',
        text: 'Enter a clear title and attach a training Video, PDF manual, or Audio instruction.',
      });
      return;
    }

    setUploading(true);
    try {
      await apiFetch<WorkTrainingMaterialRecord>('/api/training-materials', {
        method: 'POST',
        body: {
          title: title.trim(),
          description: description.trim(),
          mediaType,
          mimeType: filePayload.mimeType,
          fileName: filePayload.fileName,
          fileSizeBytes: filePayload.fileSizeBytes,
          dataUrl: filePayload.dataUrl,
          jobId: selectedJobId ? Number(selectedJobId) : null,
          shiftId: selectedShiftId ? Number(selectedShiftId) : null,
          languageCode,
          isRequiredBeforeStart,
        },
      });
      setTitle('');
      setDescription('');
      setFilePayload(null);
      setBanner({
        tone: 'success',
        text: `Uploaded ${mediaType.toUpperCase()} training guide! Hired employees can now view it immediately before starting work.`,
      });
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload training material.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    setBanner(null);
    try {
      await apiFetch(`/api/training-materials/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not delete training guide.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleAcknowledge = async (id: number) => {
    setAckLoadingId(id);
    setBanner(null);
    try {
      const res = await apiFetch<{
        material: WorkTrainingMaterialRecord;
        alreadyAcknowledged: boolean;
        pointsAwarded: number;
      }>(`/api/training-materials/${id}/acknowledge`, { method: 'POST' });
      setBanner({
        tone: 'success',
        text: res.alreadyAcknowledged
          ? 'Already marked as understood.'
          : `Awesome! You marked "${res.material.title}" as understood & ready to start (+${res.pointsAwarded} Reward Points earned)!`,
      });
      await onRefresh();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not mark training as understood.',
      });
    } finally {
      setAckLoadingId(null);
    }
  };

  const visibleMaterials = materials.filter((m) =>
    filterType === 'all' ? true : m.mediaType === filterType
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#1E2A4A] via-indigo-800 to-teal-700 text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Remote Work Onboarding &amp; Training Hub
            </div>
            <h2 className="text-xl font-extrabold mt-0.5">
              {mode === 'employer'
                ? 'Upload Training Videos, PDFs & Voice Audio for Employees'
                : 'Watch Employer Training Videos, PDFs & Voice Instructions Before Starting'}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-1 max-w-2xl">
              {mode === 'employer'
                ? 'Share clear remote step-by-step videos, PDF manuals, or recorded voice instructions at hiring time so workers understand the job 100% before starting.'
                : 'Review every video, PDF handbook, and voice note shared by your employer. Mark each guide understood to earn +30 readiness reward points!'}
            </p>
          </div>
          <div className="font-mono tabular-nums text-xs bg-white/15 border border-white/25 rounded-xl px-4 py-2.5 shrink-0">
            <div className="text-white/80">Available Guides</div>
            <div className="text-lg font-extrabold">{materials.length} Packs</div>
          </div>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium ${
            banner.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Employer Upload Form */}
      {mode === 'employer' && (
        <form
          onSubmit={(e) => void handleUpload(e)}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Attach New Training Video, PDF Guide, or Voice Audio
            </h3>
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
              {[
                { id: 'video' as const, label: 'Video (MP4/WebM)', icon: Film },
                { id: 'pdf' as const, label: 'PDF Manual', icon: FileText },
                { id: 'audio' as const, label: 'Voice / Audio', icon: Headphones },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMediaType(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                      mediaType === tab.id
                        ? 'bg-[#1E2A4A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Training Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. How to scan parcels & collect UPI"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Attach to Job Role (Optional)
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white min-h-[42px]"
              >
                <option value="">All My Hired Staff</option>
                {jobs.map((j) => (
                  <option key={j.id} value={String(j.id)}>
                    {j.title} ({j.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Language / Shift
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={languageCode}
                  onChange={(e) => setLanguageCode(e.target.value)}
                  className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white min-h-[42px]"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                  <option value="te">తెలుగు</option>
                  <option value="ta">தமிழ்</option>
                  <option value="kn">ಕನ್ನಡ</option>
                  <option value="mr">मराठी</option>
                  <option value="bn">বাংলা</option>
                  <option value="gu">ગુજરાતી</option>
                </select>
                <select
                  value={selectedShiftId}
                  onChange={(e) => setSelectedShiftId(e.target.value)}
                  className="px-2.5 py-2 text-xs border border-slate-300 rounded-xl bg-white min-h-[42px]"
                >
                  <option value="">Any Shift</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Key Step-by-Step Summary for Employee
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Watch this 2-minute training video before starting remote calls or arriving on site."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl min-h-[42px]"
              />
            </div>
          </div>

          {/* File Upload + Voice Recorder Row */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-dashed border-indigo-300 rounded-xl cursor-pointer min-h-[42px]">
              <Upload className="w-4 h-4 text-indigo-600" aria-hidden="true" />
              <span>
                {filePayload
                  ? `${filePayload.fileName} (${formatFileSize(filePayload.fileSizeBytes)}) ✓`
                  : mediaType === 'video'
                    ? 'Choose Training Video (MP4/WebM)'
                    : mediaType === 'pdf'
                      ? 'Choose Work Guide PDF'
                      : 'Choose Audio File (MP3/WAV/M4A)'}
              </span>
              <input
                type="file"
                accept={
                  mediaType === 'video'
                    ? 'video/mp4,video/webm,video/quicktime,video/ogg'
                    : mediaType === 'pdf'
                      ? 'application/pdf'
                      : 'audio/*'
                }
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => void toggleVoiceRecord()}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-xl border cursor-pointer min-h-[42px] ${
                recording
                  ? 'bg-red-600 text-white border-red-600 animate-pulse'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {recording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>Stop Recording Voice</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-rose-600" />
                  <span>Record Voice Instruction</span>
                </>
              )}
            </button>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer ml-auto">
              <input
                type="checkbox"
                checked={isRequiredBeforeStart}
                onChange={(e) => setIsRequiredBeforeStart(e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>Required before starting work</span>
            </label>

            <button
              type="submit"
              disabled={uploading || !filePayload}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#0F7B58] hover:bg-[#0B6346] rounded-xl disabled:opacity-50 cursor-pointer min-h-[42px]"
            >
              {uploading ? 'Uploading Pack…' : 'Publish Training Guide'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all' as const, label: `All (${materials.length})` },
            {
              id: 'video' as const,
              label: `Videos (${materials.filter((m) => m.mediaType === 'video').length})`,
            },
            {
              id: 'pdf' as const,
              label: `PDFs (${materials.filter((m) => m.mediaType === 'pdf').length})`,
            },
            {
              id: 'audio' as const,
              label: `Audio (${materials.filter((m) => m.mediaType === 'audio').length})`,
            },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg border cursor-pointer min-h-[34px] ${
                filterType === f.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Materials Grid */}
      {visibleMaterials.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <Film className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="text-sm font-bold text-slate-900">No training guides uploaded yet</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {mode === 'employer'
              ? 'Upload a short training video, PDF checklist, or voice recording above (or attach one directly inside the Hire & Pay form).'
              : 'When employers share remote work videos, PDF manuals, or audio instructions for your hired roles, they will appear right here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleMaterials.map((mat) => {
            const isAck = mat.acknowledgedByUids.includes(currentUserUid);
            const isOwner = mat.employerUid === currentUserUid;
            return (
              <div
                key={mat.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {mat.mediaType}
                        </span>
                        {mat.isRequiredBeforeStart && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                            Required Before Start
                          </span>
                        )}
                        <span className="text-slate-500 font-mono">
                          {formatFileSize(mat.fileSizeBytes)}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{mat.title}</h4>
                      {(mat.jobTitle || mat.companyName) && (
                        <div className="text-xs text-slate-500">
                          {mat.jobTitle || 'Role Training'}
                          {mat.companyName ? ` · ${mat.companyName}` : ''}
                        </div>
                      )}
                    </div>

                    {mode === 'employer' && isOwner && (
                      <button
                        type="button"
                        disabled={deletingId === mat.id}
                        onClick={() => void handleDelete(mat.id)}
                        aria-label="Delete training material"
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {mat.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{mat.description}</p>
                  )}

                  {/* Inline Media Player */}
                  {mat.mediaType === 'video' && (
                    <video
                      src={mat.dataUrl}
                      controls
                      preload="metadata"
                      className="w-full max-h-56 rounded-xl bg-slate-950 border border-slate-200"
                    />
                  )}

                  {mat.mediaType === 'audio' && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                      <Play className="w-4 h-4 text-emerald-700 shrink-0" />
                      <audio src={mat.dataUrl} controls className="w-full h-9" />
                    </div>
                  )}

                  {mat.mediaType === 'pdf' && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {mat.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOpenPdf(mat)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-lg hover:bg-[#15203A] cursor-pointer"
                        >
                          Read PDF In-App
                        </button>
                        <a
                          href={mat.dataUrl}
                          download={mat.fileName}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Status / Readiness Action */}
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Understood by{' '}
                    <strong className="font-mono text-slate-800">
                      {mat.acknowledgedByUids.length}
                    </strong>{' '}
                    employee(s)
                  </span>

                  {mode === 'worker' && (
                    <button
                      type="button"
                      disabled={isAck || ackLoadingId === mat.id}
                      onClick={() => void handleAcknowledge(mat.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors min-h-[36px] ${
                        isAck
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                          : 'bg-[#0F7B58] hover:bg-[#0B6346] text-white cursor-pointer'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isAck
                          ? 'Understood & Ready ✓'
                          : ackLoadingId === mat.id
                            ? 'Saving…'
                            : 'Understood & Ready (+30 pts)'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Safe In-App PDF Viewer Modal (Blob URL) */}
      {activePdf && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="text-sm font-bold truncate">
                {activePdf.title} — {activePdf.fileName}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activePdf.blobUrl}
                  download={activePdf.fileName}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </a>
                <button
                  type="button"
                  onClick={handleClosePdf}
                  aria-label="Close PDF preview"
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title={activePdf.title}
              src={activePdf.blobUrl}
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
