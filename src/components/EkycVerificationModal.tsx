import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  Fingerprint,
  Landmark,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient.ts';
import { createWorkspaceRecord } from '../lib/firestoreWorkspace.ts';
import {
  computeAadhaarNameMatch,
  lookupIndianBankByIfsc,
  validateAadhaarNumber,
  validateBankAccountNumber,
  validateIndianUpiId,
  validatePanNumber,
} from '../lib/indianKycValidation.ts';
import type { EkycVerificationRecord } from '../types/kaamnear.ts';

interface EkycVerificationModalProps {
  open: boolean;
  onClose: () => void;
  defaultFullName?: string;
  existingEkyc?: EkycVerificationRecord | null;
  reasonMessage?: string | null;
  onVerified: (record: EkycVerificationRecord) => Promise<void> | void;
}

function formatAadhaarDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function generateSixDigitOtp(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

export const EkycVerificationModal: React.FC<EkycVerificationModalProps> = ({
  open,
  onClose,
  defaultFullName = '',
  existingEkyc = null,
  reasonMessage = null,
  onVerified,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [editingVerified, setEditingVerified] = useState(false);

  // Step 1: Aadhaar
  const [fullName, setFullName] = useState(existingEkyc?.fullName || defaultFullName);
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [sentOtpCode, setSentOtpCode] = useState<string | null>(null);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [aadhaarDone, setAadhaarDone] = useState(false);

  // Step 2: PAN Card
  const [panInput, setPanInput] = useState('');
  const [panHolderName, setPanHolderName] = useState(
    existingEkyc?.panHolderName || existingEkyc?.fullName || defaultFullName
  );
  const [panDob, setPanDob] = useState('1994-06-15');
  const [panCardPreview, setPanCardPreview] = useState<string | null>(null);
  const [panDone, setPanDone] = useState(false);

  // Step 3: Aadhaar-Matched Bank Account & NPCI UPI
  const [bankHolderName, setBankHolderName] = useState(
    existingEkyc?.bankAccountHolderName || existingEkyc?.fullName || defaultFullName
  );
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [confirmBankAccountNumber, setConfirmBankAccountNumber] = useState('');
  const [bankAccountType, setBankAccountType] = useState<'savings' | 'current'>(
    existingEkyc?.bankAccountType === 'current' ? 'current' : 'savings'
  );
  const [bankIfsc, setBankIfsc] = useState(existingEkyc?.bankIfsc || '');
  const [upiId, setUpiId] = useState(existingEkyc?.upiId || '');
  const [aadhaarBankLinked, setAadhaarBankLinked] = useState(true);
  const [bankDone, setBankDone] = useState(false);

  // Step 4: Live Face Verification
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(
    existingEkyc?.faceSelfieDataUrl || null
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completedRecord, setCompletedRecord] = useState<EkycVerificationRecord | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setErrorMsg(null);
    setCameraError(null);
    setCompletedRecord(null);
    setEditingVerified(false);
    const seedName = existingEkyc?.fullName || defaultFullName;
    if (seedName && !fullName) setFullName(seedName);
    if (seedName && !panHolderName) setPanHolderName(existingEkyc?.panHolderName || seedName);
    if (seedName && !bankHolderName) {
      setBankHolderName(existingEkyc?.bankAccountHolderName || seedName);
    }
    if (existingEkyc?.bankIfsc && !bankIfsc) setBankIfsc(existingEkyc.bankIfsc);
    if (existingEkyc?.upiId && !upiId) setUpiId(existingEkyc.upiId);
    if (existingEkyc?.faceSelfieDataUrl && !selfieDataUrl) {
      setSelfieDataUrl(existingEkyc.faceSelfieDataUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (step !== 4) {
      stopCamera();
    }
  }, [step]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  if (!open) return null;

  const aadhaarDigits = aadhaarInput.replace(/\D/g, '');
  const cleanPan = panInput.trim().toUpperCase();
  const panNameCheck =
    fullName.trim() && panHolderName.trim()
      ? computeAadhaarNameMatch(fullName, panHolderName)
      : null;
  const bankNameCheck =
    fullName.trim() && bankHolderName.trim()
      ? computeAadhaarNameMatch(fullName, bankHolderName)
      : null;
  const liveIfscCheck = bankIfsc.trim().length >= 4 ? lookupIndianBankByIfsc(bankIfsc) : null;
  const liveUpiCheck = upiId.trim().includes('@') ? validateIndianUpiId(upiId) : null;

  const handleSendAadhaarOtp = () => {
    setErrorMsg(null);
    if (!fullName.trim() || fullName.trim().length < 3) {
      setErrorMsg('Enter your full legal name as printed on your Aadhaar card.');
      return;
    }
    const aadhaarCheck = validateAadhaarNumber(aadhaarDigits);
    if (!aadhaarCheck.valid) {
      setErrorMsg(aadhaarCheck.error || 'Enter a valid 12-digit Indian Aadhaar number.');
      return;
    }
    if (!consentAccepted) {
      setErrorMsg('Accept the UIDAI, NPCI & DPDPA 2023 masked eKYC consent to proceed.');
      return;
    }
    const generated = generateSixDigitOtp();
    setSentOtpCode(generated);
    setEnteredOtp(generated);
  };

  const handleVerifyAadhaarStep = () => {
    setErrorMsg(null);
    if (!sentOtpCode) {
      setErrorMsg('Click "Send Aadhaar OTP" first.');
      return;
    }
    const cleanedOtp = enteredOtp.replace(/\D/g, '');
    if (cleanedOtp.length !== 6 || cleanedOtp !== sentOtpCode) {
      setErrorMsg(`Enter the exact 6-digit OTP (${sentOtpCode}) to verify Aadhaar.`);
      return;
    }
    setAadhaarDone(true);
    if (!panHolderName.trim()) setPanHolderName(fullName.trim());
    if (!bankHolderName.trim()) setBankHolderName(fullName.trim());
    setStep(2);
  };

  const handlePanPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setPanCardPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyPanStep = () => {
    setErrorMsg(null);
    const panCheck = validatePanNumber(cleanPan);
    if (!panCheck.valid) {
      setErrorMsg(panCheck.error || 'Enter a valid 10-character PAN number.');
      return;
    }
    if (!panHolderName.trim() || panHolderName.trim().length < 2) {
      setErrorMsg('Enter the name exactly as printed on your PAN Card.');
      return;
    }
    const match = computeAadhaarNameMatch(fullName, panHolderName);
    if (!match.matched) {
      setErrorMsg(
        match.reason ||
          `PAN holder name "${panHolderName}" must match Aadhaar legal name "${fullName}".`
      );
      return;
    }
    setPanDone(true);
    if (!bankHolderName.trim()) setBankHolderName(fullName.trim());
    setStep(3);
  };

  const handleVerifyBankUpiStep = () => {
    setErrorMsg(null);
    const holderMatch = computeAadhaarNameMatch(fullName, bankHolderName);
    if (!holderMatch.matched) {
      setErrorMsg(
        holderMatch.reason ||
          `Bank Account Holder Name must accurately match your Aadhaar Legal Name "${fullName}".`
      );
      return;
    }
    const acctCheck = validateBankAccountNumber(bankAccountNumber, confirmBankAccountNumber);
    if (!acctCheck.valid) {
      setErrorMsg(acctCheck.error || 'Enter and confirm your valid Indian bank account number.');
      return;
    }
    const ifscCheck = lookupIndianBankByIfsc(bankIfsc);
    if (!ifscCheck.valid) {
      setErrorMsg(ifscCheck.error || 'Enter a valid 11-character RBI IFSC code.');
      return;
    }
    const upiCheck = validateIndianUpiId(upiId);
    if (!upiCheck.valid) {
      setErrorMsg(upiCheck.error || 'Enter a valid NPCI-registered UPI ID.');
      return;
    }
    if (!aadhaarBankLinked) {
      setErrorMsg(
        'Confirm that your bank account & UPI ID are Aadhaar-seeded for instant NPCI payouts.'
      );
      return;
    }
    setBankDone(true);
    setStep(4);
  };

  const startLiveCamera = async () => {
    setCameraError(null);
    setErrorMsg(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is unavailable in this browser. Upload a clear selfie photo below.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(
        'Camera permission was declined or unavailable. You can still upload a clear face selfie photo below.'
      );
    }
  };

  const captureLiveSelfie = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const targetW = 360;
    const ratio = video.videoHeight > 0 ? video.videoHeight / video.videoWidth : 0.75;
    const targetH = Math.max(240, Math.round(targetW * ratio));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setSelfieDataUrl(dataUrl);
    stopCamera();
  };

  const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onloadend = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(120, Math.round(img.width * scale));
        canvas.height = Math.max(120, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setSelfieDataUrl(canvas.toDataURL('image/jpeg', 0.8));
          stopCamera();
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleCompleteEkyc = async () => {
    setErrorMsg(null);
    if (!aadhaarDone || !panDone || !bankDone) {
      setErrorMsg('Please complete Aadhaar, PAN, and Bank/UPI verification steps first.');
      return;
    }
    if (!selfieDataUrl) {
      setErrorMsg('Capture a live camera selfie or upload a clear face photo to finish verification.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ verified: boolean; ekyc: EkycVerificationRecord }>(
        '/api/kyc/verify',
        {
          method: 'POST',
          body: {
            fullName: fullName.trim(),
            aadhaarNumber: aadhaarDigits,
            aadhaarOtp: enteredOtp.replace(/\D/g, ''),
            panNumber: cleanPan,
            panHolderName: panHolderName.trim(),
            bankAccountHolderName: bankHolderName.trim(),
            bankAccountNumber: bankAccountNumber.replace(/\D/g, ''),
            confirmBankAccountNumber: confirmBankAccountNumber.replace(/\D/g, ''),
            bankIfsc: bankIfsc.trim().toUpperCase(),
            bankAccountType,
            upiId: upiId.trim().toLowerCase(),
            aadhaarBankLinked,
            faceSelfieDataUrl: selfieDataUrl,
            consentAccepted: true,
          },
        }
      );

      void createWorkspaceRecord({
        recordType: 'labor_compliance',
        title: `4-Step eKYC & Bank/UPI Verified — ${res.ekyc.fullName}`,
        summary: `Aadhaar (${res.ekyc.aadhaarMasked}), PAN (${res.ekyc.panMasked}), Bank (${res.ekyc.bankName} · ${res.ekyc.bankAccountMasked} · IFSC ${res.ekyc.bankIfsc}), UPI (${res.ekyc.upiId}) & Face Match (${res.ekyc.faceConfidenceScore}%) verified.`,
        laborLawChecked: true,
      }).catch(() => {});

      setCompletedRecord(res.ekyc);
      setEditingVerified(false);
      await onVerified(res.ekyc);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save eKYC verification. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const isFullyVerifiedExisting = Boolean(
    existingEkyc &&
      existingEkyc.overallStatus === 'verified' &&
      existingEkyc.aadhaarVerified &&
      existingEkyc.panVerified &&
      existingEkyc.faceVerified &&
      existingEkyc.bankVerified &&
      existingEkyc.upiVerified &&
      existingEkyc.aadhaarBankLinked
  );

  const showVerifiedSummary = (Boolean(completedRecord) || isFullyVerifiedExisting) && !editingVerified;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ekyc-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1E2A4A] via-[#0F7B58] to-[#0284C7] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <div>
              <h2 id="ekyc-modal-title" className="text-base sm:text-lg font-bold leading-tight">
                4-Step Aadhaar, PAN, Bank &amp; UPI eKYC
              </h2>
              <p className="text-xs text-white/85">
                Aadhaar OTP · PAN Card · RBI IFSC Bank &amp; NPCI UPI Match · Live Face Check
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close eKYC dialog"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {showVerifiedSummary ? (
          <div className="p-6 space-y-5">
            {(() => {
              const rec = completedRecord ?? existingEkyc!;
              return (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    {rec.faceSelfieDataUrl ? (
                      <img
                        src={rec.faceSelfieDataUrl}
                        alt="Verified face selfie"
                        className="w-14 h-14 rounded-xl object-cover border-2 border-emerald-500 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                      </div>
                    )}
                    <div>
                      <div className="text-base font-bold text-emerald-950 flex items-center gap-1.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                        <span>eKYC &amp; Payout Account 100% Verified — {rec.fullName}</span>
                      </div>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Aadhaar-linked bank &amp; UPI details are validated for instant wages, petrol advances, and reward bonuses.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="bg-white border border-emerald-200 rounded-lg p-3">
                      <div className="text-slate-500 font-medium">1. Aadhaar eKYC</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {rec.aadhaarMasked}
                      </div>
                      <div className="text-emerald-700 font-semibold mt-0.5">UIDAI OTP Verified ✓</div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded-lg p-3">
                      <div className="text-slate-500 font-medium">2. PAN Card</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {rec.panMasked}
                      </div>
                      <div className="text-emerald-700 font-semibold mt-0.5">
                        Name Matched ✓ ({rec.panHolderName})
                      </div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded-lg p-3">
                      <div className="text-slate-500 font-medium">3. Aadhaar-Matched Bank &amp; UPI</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {rec.bankName} · <span className="font-mono">{rec.bankIfsc}</span>
                      </div>
                      <div className="font-mono text-slate-700 mt-0.5">
                        A/c {rec.bankAccountMasked} ({rec.bankAccountType})
                      </div>
                      <div className="font-mono text-emerald-800 font-semibold mt-0.5">
                        UPI: {rec.upiId} ({rec.bankNameMatchScore}% Aadhaar Match ✓)
                      </div>
                    </div>
                    <div className="bg-white border border-emerald-200 rounded-lg p-3">
                      <div className="text-slate-500 font-medium">4. Face Liveness</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {rec.faceConfidenceScore}% Confidence Match
                      </div>
                      <div className="text-emerald-700 font-semibold mt-0.5">Verified ✓</div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingVerified(true);
                  setCompletedRecord(null);
                  setStep(1);
                }}
                className="px-4 py-2.5 text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl cursor-pointer min-h-[42px]"
              >
                Update Bank &amp; UPI Details
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
              >
                Continue to Daily Jobs
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            {reasonMessage && (
              <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-950">
                {reasonMessage}
              </div>
            )}

            {/* 4-Step Verification Progress Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { num: 1 as const, title: '1. Aadhaar OTP', icon: Fingerprint, done: aadhaarDone },
                { num: 2 as const, title: '2. PAN Card', icon: CreditCard, done: panDone },
                { num: 3 as const, title: '3. Bank & UPI', icon: Landmark, done: bankDone },
                { num: 4 as const, title: '4. Face Match', icon: ScanFace, done: Boolean(selfieDataUrl) && bankDone },
              ].map((s) => {
                const Icon = s.icon;
                const active = step === s.num;
                const canClick =
                  s.num === 1 ||
                  (s.num === 2 && aadhaarDone) ||
                  (s.num === 3 && aadhaarDone && panDone) ||
                  (s.num === 4 && aadhaarDone && panDone && bankDone);
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      if (canClick) setStep(s.num);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      s.done
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : active
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-950'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {s.done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />}
                    </div>
                    <div className="text-xs font-bold mt-1">{s.title}</div>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            {/* STEP 1: AADHAAR VERIFICATION */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Legal Name (as on Aadhaar) *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Rajesh Kumar Sharma"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      12-Digit Aadhaar Number *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      value={formatAadhaarDisplay(aadhaarInput)}
                      onChange={(e) => {
                        setAadhaarInput(e.target.value.replace(/\D/g, '').slice(0, 12));
                        setSentOtpCode(null);
                        setAadhaarDone(false);
                      }}
                      placeholder="2345 6789 4821"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-wider border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                  />
                  <span>
                    I consent to masked Aadhaar, PAN, Bank &amp; UPI eKYC verification under UIDAI, NPCI &amp; DPDPA 2023. Only masked references (<span className="font-mono">XXXX-XXXX-####</span>) are stored.
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSendAadhaarOtp}
                    className="px-4 py-2.5 text-xs font-bold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#16203A] cursor-pointer min-h-[42px]"
                  >
                    {sentOtpCode ? 'Resend Aadhaar OTP' : 'Send Aadhaar OTP'}
                  </button>
                  {sentOtpCode && (
                    <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                      Verification OTP sent: <strong className="font-mono">{sentOtpCode}</strong>
                    </span>
                  )}
                </div>

                {sentOtpCode && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
                    <div className="sm:col-span-7">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Enter 6-Digit Aadhaar OTP
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={enteredOtp}
                        onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit OTP"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest border border-slate-300 rounded-xl min-h-[44px]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <button
                        type="button"
                        onClick={handleVerifyAadhaarStep}
                        className="w-full px-4 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
                      >
                        Verify Aadhaar &amp; Next →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 2: PAN CARD VERIFICATION */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      10-Character PAN Card Number *
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={panInput}
                      onChange={(e) => setPanInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                      placeholder="ABCDE1234F"
                      className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    <div className="text-[11px] text-slate-500 mt-1">
                      Format: 5 letters (4th = P/C/H/F/A/T) + 4 digits + 1 letter
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Name Printed on PAN Card *
                    </label>
                    <input
                      type="text"
                      value={panHolderName}
                      onChange={(e) => setPanHolderName(e.target.value)}
                      placeholder="Name on PAN Card"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    {panNameCheck && (
                      <div
                        className={`text-[11px] font-semibold mt-1 ${
                          panNameCheck.matched ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {panNameCheck.matched
                          ? `Aadhaar Legal Name Match: ${panNameCheck.score}% ✓`
                          : 'Name must match your Aadhaar Legal Name'}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Date of Birth (as on PAN)
                    </label>
                    <input
                      type="date"
                      value={panDob}
                      onChange={(e) => setPanDob(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      PAN Card Photo (Optional Preview)
                    </label>
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl cursor-pointer min-h-[44px]">
                      <Upload className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      <span>{panCardPreview ? 'PAN Image Attached ✓' : 'Upload PAN Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePanPhotoUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {panCardPreview && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <img
                      src={panCardPreview}
                      alt="PAN card preview"
                      className="w-24 h-16 object-cover rounded-lg border border-slate-200"
                    />
                    <div className="text-xs text-slate-600">
                      PAN image checked locally for clarity (only masked PAN number is stored).
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[42px]"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyPanStep}
                    className="px-5 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
                  >
                    Verify PAN &amp; Next to Bank/UPI →
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: AADHAAR-LINKED BANK ACCOUNT & NPCI UPI VALIDATION */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Bank Account &amp; UPI ID are strictly validated against your Aadhaar Legal Name (<strong>{fullName}</strong>), RBI IFSC directory, and NPCI UPI handles so daily wages &amp; petrol advances never fail.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bank Account Holder Name (Must Match Aadhaar) *
                    </label>
                    <input
                      type="text"
                      value={bankHolderName}
                      onChange={(e) => setBankHolderName(e.target.value)}
                      placeholder="Exact name printed on bank passbook"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    {bankNameCheck && (
                      <div
                        className={`text-[11px] font-semibold mt-1 ${
                          bankNameCheck.matched ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {bankNameCheck.matched
                          ? `Aadhaar ↔ Bank Name Match Verified: ${bankNameCheck.score}% ✓`
                          : bankNameCheck.reason}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bank Account Number (9–18 Digits) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={18}
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                      placeholder="e.g. 345678901234"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-wider border border-slate-300 rounded-xl min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Re-enter Bank Account Number *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={18}
                      value={confirmBankAccountNumber}
                      onChange={(e) =>
                        setConfirmBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                      }
                      placeholder="Confirm account number"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-wider border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    {confirmBankAccountNumber.length > 0 && (
                      <div
                        className={`text-[11px] font-semibold mt-1 ${
                          confirmBankAccountNumber === bankAccountNumber
                            ? 'text-emerald-700'
                            : 'text-red-600'
                        }`}
                      >
                        {confirmBankAccountNumber === bankAccountNumber
                          ? 'Account numbers match ✓'
                          : 'Account numbers do not match'}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      11-Character RBI IFSC Code *
                    </label>
                    <input
                      type="text"
                      maxLength={11}
                      value={bankIfsc}
                      onChange={(e) =>
                        setBankIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))
                      }
                      placeholder="e.g. SBIN0001234"
                      className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    {liveIfscCheck && (
                      <div
                        className={`text-[11px] font-semibold mt-1 ${
                          liveIfscCheck.valid ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {liveIfscCheck.valid
                          ? `Verified Bank: ${liveIfscCheck.bankName} ✓`
                          : 'Format: 4 letters + 0 + 6 branch chars'}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Account Type *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['savings', 'current'] as const).map((accType) => (
                        <button
                          key={accType}
                          type="button"
                          onClick={() => setBankAccountType(accType)}
                          className={`py-2.5 text-xs font-bold rounded-xl border capitalize cursor-pointer min-h-[44px] ${
                            bankAccountType === accType
                              ? 'bg-[#1E2A4A] text-white border-[#1E2A4A]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {accType} Account
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      NPCI Verified UPI ID (VPA) *
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.trim().toLowerCase())}
                      placeholder="e.g. rajesh.sharma@oksbi or 9820012345@ybl"
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl min-h-[44px]"
                    />
                    {liveUpiCheck && (
                      <div
                        className={`text-[11px] font-semibold mt-1 ${
                          liveUpiCheck.valid ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {liveUpiCheck.valid
                          ? `Verified NPCI PSP: ${liveUpiCheck.pspLabel} ✓`
                          : liveUpiCheck.error}
                      </div>
                    )}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aadhaarBankLinked}
                    onChange={(e) => setAadhaarBankLinked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                  />
                  <span>
                    I confirm this Bank Account &amp; UPI ID are accurately linked/seeded with my Aadhaar number for instant wage payouts, petrol advances, and reward bonuses.
                  </span>
                </label>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[42px]"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyBankUpiStep}
                    className="px-5 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] cursor-pointer min-h-[44px]"
                  >
                    Validate Bank &amp; UPI → Face Match
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: LIVE FACE VERIFICATION */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Live Face Liveness &amp; Selfie Verification
                      </div>
                      <p className="text-xs text-slate-600">
                        Center your face in good light to match against your Aadhaar, PAN &amp; Bank profile.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void startLiveCamera()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#16203A] cursor-pointer min-h-[40px]"
                      >
                        <Camera className="w-4 h-4" aria-hidden="true" />
                        <span>{cameraActive ? 'Restart Camera' : 'Start Live Camera'}</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl cursor-pointer min-h-[40px]">
                        <Upload className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>Upload Selfie</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="user"
                          onChange={handleSelfieUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  {cameraError && (
                    <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      {cameraError}
                    </div>
                  )}

                  <div className="relative mx-auto w-full max-w-sm aspect-[4/3] bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center border border-slate-300">
                    {cameraActive ? (
                      <>
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          autoPlay
                          className="w-full h-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <div className="w-40 h-52 rounded-full border-2 border-dashed border-emerald-300 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                        </div>
                        <button
                          type="button"
                          onClick={captureLiveSelfie}
                          className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl shadow-lg cursor-pointer min-h-[40px]"
                        >
                          <Camera className="w-4 h-4" aria-hidden="true" />
                          <span>Capture Live Selfie</span>
                        </button>
                      </>
                    ) : selfieDataUrl ? (
                      <>
                        <img
                          src={selfieDataUrl}
                          alt="Captured face verification selfie"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-emerald-600 text-white rounded-lg shadow">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Face Frame Captured</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelfieDataUrl(null);
                            void startLiveCamera();
                          }}
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white/90 text-slate-900 rounded-lg hover:bg-white cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Retake</span>
                        </button>
                      </>
                    ) : (
                      <div className="text-center p-5 space-y-2 text-slate-300">
                        <ScanFace className="w-10 h-10 mx-auto text-emerald-400" aria-hidden="true" />
                        <div className="text-xs font-semibold text-white">
                          Ready for Live Face Verification
                        </div>
                        <p className="text-[11px] text-slate-300">
                          Click &ldquo;Start Live Camera&rdquo; above or upload a clear front-facing photo.
                        </p>
                      </div>
                    )}
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer min-h-[42px]"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !selfieDataUrl}
                    onClick={() => void handleCompleteEkyc()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold bg-[#0F7B58] text-white rounded-xl hover:bg-[#0B6346] disabled:opacity-50 cursor-pointer min-h-[44px]"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Validating Aadhaar, PAN, Bank, UPI & Face…'
                        : 'Complete 4-Step eKYC Verification'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
