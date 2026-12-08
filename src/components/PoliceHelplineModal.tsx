import React, { useState } from 'react';
import {
  AlertTriangle,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { buildWhatsAppShareUrl } from '../lib/contactUtils.ts';

interface PoliceHelplineModalProps {
  open: boolean;
  onClose: () => void;
}

const INDIA_HELPLINES = [
  {
    number: '112',
    label: 'National Emergency (ERSS)',
    detail: '24×7 Pan-India Police, Fire & Medical Emergency Dispatch',
    priority: true,
  },
  {
    number: '100',
    label: 'Police Control Room',
    detail: 'Direct local Police emergency assistance across Indian states',
    priority: true,
  },
  {
    number: '1091',
    label: 'Women Police Helpline',
    detail: '24×7 Police assistance for women workplace & transit safety (also 181)',
    priority: false,
  },
  {
    number: '1930',
    label: 'Cyber Crime & Job Fraud Helpline',
    detail: 'Report fake job fees, UPI scams, or impersonation immediately',
    priority: false,
  },
  {
    number: '108',
    label: 'Emergency Ambulance',
    detail: 'Immediate medical & worksite injury ambulance response',
    priority: false,
  },
  {
    number: '1800118005',
    label: 'National Labour / Grievance Helpline',
    detail: 'Report illegal wage withholding, unsafe sites, or child labour (1098)',
    priority: false,
  },
] as const;

export const PoliceHelplineModal: React.FC<PoliceHelplineModalProps> = ({ open, onClose }) => {
  const [locating, setLocating] = useState(false);
  const [sosNote, setSosNote] = useState<string | null>(null);

  if (!open) return null;

  const handleShareSosWhatsApp = () => {
    setSosNote(null);
    if (!navigator.geolocation) {
      const fallbackUrl = buildWhatsAppShareUrl(
        'URGENT SAFETY ALERT (Daily Jobs): I need immediate help at my current worksite. Please call me or contact Police 112.'
      );
      window.location.href = fallbackUrl;
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
        const url = buildWhatsAppShareUrl(
          `URGENT SAFETY ALERT (Daily Jobs): I need immediate help. My live GPS location: ${mapsLink} — Please call me or dial Police 112.`
        );
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
        setSosNote(`GPS coordinates (${lat}, ${lng}) attached to WhatsApp SOS message.`);
      },
      () => {
        setLocating(false);
        const url = buildWhatsAppShareUrl(
          'URGENT SAFETY ALERT (Daily Jobs): I need immediate help at my current worksite. Please call me or contact Police 112.'
        );
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
        setSosNote('Location permission unavailable — opened WhatsApp SOS without GPS coordinates.');
      },
      { timeout: 6000 }
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="India Police and Emergency Safety Helpline"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* High-Visibility Emergency Header */}
        <div className="bg-gradient-to-r from-red-700 via-red-800 to-slate-900 px-5 sm:px-6 py-4 text-white flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <ShieldAlert className="w-4 h-4" />
              <span>24×7 Pan-India Emergency &amp; Workplace Safety Support</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              Police Helpline &amp; Emergency SOS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close police helpline dialog"
            className="w-10 h-10 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Helplines */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Immediate 112 / 100 Emergency Call Strip */}
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-red-950">
                In Immediate Danger? Call Police Now
              </div>
              <p className="text-xs text-red-900">
                Dial 112 (All-in-One India Emergency) or 100 (Police) directly from your phone.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="tel:112"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg min-h-[44px] whitespace-nowrap shadow-sm"
              >
                <Phone className="w-4 h-4" />
                Call 112
              </a>
              <a
                href="tel:100"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold bg-white hover:bg-red-100 text-red-800 border border-red-300 rounded-lg min-h-[44px] whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                Call 100
              </a>
            </div>
          </div>

          {/* Live GPS WhatsApp SOS */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-700" />
                <span>Share Live GPS SOS on WhatsApp</span>
              </div>
              <p className="text-xs text-slate-600">
                Send your current Google Maps coordinates to family or a trusted contact in 1 tap.
              </p>
              {sosNote && <p className="text-xs font-medium text-emerald-700 pt-1">{sosNote}</p>}
            </div>
            <button
              type="button"
              onClick={handleShareSosWhatsApp}
              disabled={locating}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg min-h-[44px] whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              {locating ? 'Getting GPS…' : 'Send WhatsApp SOS'}
            </button>
          </div>

          {/* All Official India Emergency Helplines */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900">
              Official Indian Emergency &amp; Worker Safety Numbers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {INDIA_HELPLINES.map((item) => (
                <div
                  key={item.number}
                  className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                    item.priority
                      ? 'bg-red-50/40 border-red-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-slate-900">{item.label}</div>
                    <p className="text-[11px] text-slate-600 leading-snug">{item.detail}</p>
                  </div>
                  <a
                    href={`tel:${item.number}`}
                    className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-bold font-mono tabular-nums rounded-lg shrink-0 min-h-[40px] whitespace-nowrap ${
                      item.priority
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {item.number}
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Worker & Employer Safety Reminders */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Zero-Tolerance Safety &amp; Anti-Fraud Rule</div>
              <p>
                Daily Jobs is 100% free for job seekers. Never pay cash, UPI deposits, or
                registration fees to any employer or recruiter. Leave any unsafe worksite
                immediately and dial 112 / 100 or 1930 for cyber/UPI fraud.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Helplines connect directly via your phone dialer</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#16203A] text-white rounded-lg cursor-pointer min-h-[40px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
