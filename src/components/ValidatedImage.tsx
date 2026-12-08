import React, { useEffect, useState } from 'react';
import { AlertTriangle, ImageOff, Loader2 } from 'lucide-react';
import { checkImageUrlReachable } from '../lib/imageValidator.ts';
import type { ImageValidationResult } from '../types/kaamnear.ts';

interface ValidatedImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  showDiagnostics?: boolean;
  onValidationComplete?: (result: ImageValidationResult) => void;
}

/**
 * Enforces pre-render URL syntax, server reachability probe, and browser decode
 * validation BEFORE mounting an <img> element into the DOM.
 */
export const ValidatedImage: React.FC<ValidatedImageProps> = ({
  src,
  alt,
  className = 'w-full h-48 object-cover',
  fallbackLabel,
  showDiagnostics = false,
  onValidationComplete,
}) => {
  const [status, setStatus] = useState<'idle' | 'validating' | 'valid' | 'invalid'>('idle');
  const [result, setResult] = useState<ImageValidationResult | null>(null);

  useEffect(() => {
    const url = (src || '').trim();
    if (!url) {
      const emptyResult: ImageValidationResult = {
        url: '',
        reachable: false,
        reason: 'No image URL provided.',
        checkedAt: new Date().toISOString(),
      };
      setStatus('invalid');
      setResult(emptyResult);
      onValidationComplete?.(emptyResult);
      return;
    }

    let cancelled = false;
    setStatus('validating');

    checkImageUrlReachable(url).then((res) => {
      if (cancelled) return;
      setResult(res);
      setStatus(res.reachable ? 'valid' : 'invalid');
      onValidationComplete?.(res);
    });

    return () => {
      cancelled = true;
    };
  }, [src, onValidationComplete]);

  if (status === 'validating' || status === 'idle') {
    return (
      <div
        className={`${className} bg-[#F1F5F9] border border-[#E2E8F0] flex flex-col items-center justify-center gap-2 text-[#475569]`}
        aria-busy="true"
      >
        <Loader2 className="w-5 h-5 animate-spin text-[#1E2A4A]" />
        <span className="text-xs font-medium">Verifying image reachability…</span>
      </div>
    );
  }

  if (status === 'invalid' || !result?.reachable) {
    return (
      <div
        className={`${className} bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex flex-col items-center justify-center text-center gap-2`}
        role="img"
        aria-label={alt}
      >
        <div className="w-9 h-9 rounded-md bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          {result?.reason ? <AlertTriangle className="w-4 h-4" /> : <ImageOff className="w-4 h-4" />}
        </div>
        <div className="text-xs font-semibold text-[#0F172A]">
          {fallbackLabel || alt}
        </div>
        <p className="text-[11px] text-[#475569] max-w-[240px] leading-snug">
          {result?.reason || 'Image could not be verified before rendering.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      <img
        src={result.url}
        alt={alt}
        referrerPolicy="no-referrer"
        className={className}
      />
      {showDiagnostics && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#475569] font-mono tabular-nums">
          <span className="text-[#16A34A] font-semibold">Verified HTTP {result.statusCode ?? 200}</span>
          <span aria-hidden="true">·</span>
          <span>{result.contentType || 'image/*'}</span>
          {result.dimensions && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {result.dimensions.width}×{result.dimensions.height}
              </span>
            </>
          )}
          {result.latencyMs !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span>{result.latencyMs}ms</span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
