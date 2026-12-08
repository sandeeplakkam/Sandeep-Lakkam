import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';
import { ValidatedImage } from './ValidatedImage.tsx';
import { isSafeHttpUrl } from '../lib/imageValidator.ts';

export interface GalleryImageMeta {
  title: string;
  subtitle?: string;
  category?: string;
}

export interface MasonryImageGalleryProps {
  /** Array of image URLs to render in the responsive masonry grid. */
  images: string[];
  /** Optional metadata keyed by image URL for captions and category filtering. */
  captions?: Record<string, GalleryImageMeta>;
  title?: string;
  subtitle?: string;
  /** Allows appending additional live image URLs into the gallery array. */
  allowCustomUrl?: boolean;
  onAddImageUrl?: (url: string) => void;
  onRemoveImageUrl?: (url: string) => void;
  customUrls?: string[];
  onFilterByCategory?: (category: string) => void;
  className?: string;
}

// Curated aspect ratio cadence creates a natural staggered masonry silhouette across columns
const MASONRY_ASPECT_CLASSES = [
  'aspect-[4/5]',
  'aspect-[4/3]',
  'aspect-[3/4]',
  'aspect-[16/10]',
  'aspect-square',
  'aspect-[4/5]',
  'aspect-[16/11]',
  'aspect-[3/4]',
] as const;

function deriveTitleFromUrl(url: string, index: number): string {
  try {
    const clean = url.split('?')[0].split('#')[0];
    const lastSegment = clean.split('/').filter(Boolean).pop() || '';
    const withoutExt = lastSegment
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/_\d{10,}$/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    if (withoutExt.length >= 3) {
      return withoutExt.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  } catch {
    // Fall back to numbered label
  }
  return `Gallery Photo ${String(index + 1).padStart(2, '0')}`;
}

export const MasonryImageGallery: React.FC<MasonryImageGalleryProps> = ({
  images,
  captions,
  title = 'Verified Worksites & Workforce Gallery',
  subtitle = 'Explore real workplaces, teams, and daily-shift environments across India',
  allowCustomUrl = false,
  onAddImageUrl,
  onRemoveImageUrl,
  customUrls = [],
  onFilterByCategory,
  className = '',
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const customUrlSet = useMemo(() => new Set(customUrls), [customUrls]);

  const categories = useMemo(() => {
    if (!captions) return [];
    const seen = new Set<string>();
    for (const url of images) {
      const cat = captions[url]?.category;
      if (cat) seen.add(cat);
    }
    return seen.size > 1 ? ['All', ...Array.from(seen)] : [];
  }, [images, captions]);

  const visibleImages = useMemo(() => {
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const raw of images) {
      const trimmed = raw.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      if (selectedCategory !== 'All' && captions?.[trimmed]?.category !== selectedCategory) {
        continue;
      }
      seen.add(trimmed);
      unique.push(trimmed);
    }
    return unique;
  }, [images, captions, selectedCategory]);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  const showPrevious = useCallback(() => {
    setLightboxIndex((curr) => {
      if (curr === null || visibleImages.length === 0) return null;
      return (curr - 1 + visibleImages.length) % visibleImages.length;
    });
  }, [visibleImages.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((curr) => {
      if (curr === null || visibleImages.length === 0) return null;
      return (curr + 1) % visibleImages.length;
    });
  }, [visibleImages.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        showPrevious();
      } else if (event.key === 'ArrowRight') {
        showNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, closeLightbox, showPrevious, showNext]);

  const handleAddUrlSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlError('Enter an image URL starting with https:// or /src/assets/.');
      return;
    }
    const check = isSafeHttpUrl(trimmed);
    if (!check.valid) {
      setUrlError(check.reason || 'Please enter a valid image URL.');
      return;
    }
    if (images.includes(trimmed)) {
      setUrlError('This image URL is already in the gallery.');
      return;
    }
    setUrlError(null);
    onAddImageUrl?.(trimmed);
    setUrlInput('');
    setSelectedCategory('All');
  };

  const activeLightboxUrl =
    lightboxIndex !== null && lightboxIndex < visibleImages.length
      ? visibleImages[lightboxIndex]
      : null;
  const activeLightboxMeta = activeLightboxUrl ? captions?.[activeLightboxUrl] : undefined;

  return (
    <section
      aria-label={title}
      className={`bg-gradient-to-br from-white via-amber-50/25 to-emerald-50/30 border border-slate-200 rounded-2xl overflow-hidden shadow-xs ${className}`}
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-rose-500 via-emerald-500 to-indigo-600" />
      <div className="p-5 sm:p-6 lg:p-7 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-bold bg-gradient-to-r from-orange-600 via-rose-600 to-emerald-700 bg-clip-text text-transparent">
              Vibrant Photo Showcase
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {visibleImages.length} {visibleImages.length === 1 ? 'image' : 'images'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            {title}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{subtitle}</p>
        </div>

        {/* Optional Live URL Input */}
        {allowCustomUrl && onAddImageUrl && (
          <form
            onSubmit={handleAddUrlSubmit}
            className="w-full lg:w-auto lg:min-w-[360px] space-y-1.5"
          >
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <ImagePlus className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="Paste image URL (https://…) to add"
                  aria-label="Add image URL to gallery"
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1E2A4A] hover:bg-[#16203A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
              >
                Add Image
              </button>
            </div>
            {urlError && <p className="text-xs text-red-600">{urlError}</p>}
          </form>
        )}
      </div>

      {/* Interactive Category Filter Tabs */}
      {categories.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[36px] ${
                  active
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:text-emerald-800 hover:border-emerald-300 hover:bg-emerald-50/50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Responsive CSS Masonry Grid */}
      {visibleImages.length === 0 ? (
        <div className="py-12 px-4 text-center bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <p className="text-sm font-semibold text-slate-900">No images in this view yet</p>
          <p className="text-xs text-slate-600">
            Select another category or add an image URL to populate the masonry gallery.
          </p>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="mt-2 px-4 py-2 text-xs font-semibold text-emerald-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Show All Photos
            </button>
          )}
        </div>
      ) : (
        <div className="masonry-gallery" role="list" aria-label="Masonry image gallery">
          {visibleImages.map((url, idx) => {
            const meta = captions?.[url];
            const itemTitle = meta?.title || deriveTitleFromUrl(url, idx);
            const aspectClass = MASONRY_ASPECT_CLASSES[idx % MASONRY_ASPECT_CLASSES.length];
            const isCustom = customUrlSet.has(url);

            return (
              <figure
                key={`${url}-${idx}`}
                role="listitem"
                className="masonry-gallery-item group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 hover:border-emerald-300 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 rounded-xl overflow-hidden"
                  aria-label={`View ${itemTitle} in full screen`}
                >
                  <div className={`relative w-full overflow-hidden ${aspectClass}`}>
                    <ValidatedImage
                      src={url}
                      alt={itemTitle}
                      fallbackLabel={itemTitle}
                      className="masonry-gallery-media w-full h-full object-cover"
                    />

                    {/* Hover Overlay with Measured Contrast Scrim */}
                    <div className="masonry-gallery-overlay absolute inset-0 flex flex-col justify-between p-3.5 pointer-events-none">
                      <div className="flex items-start justify-end">
                        <span className="w-8 h-8 rounded-lg bg-slate-950/60 text-white flex items-center justify-center backdrop-blur-xs">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      <div className="space-y-0.5 text-white">
                        {meta?.category && (
                          <div className="text-[11px] font-medium text-amber-200">
                            {meta.category}
                            {meta.subtitle ? ` · ${meta.subtitle}` : ''}
                          </div>
                        )}
                        <figcaption className="text-sm font-semibold leading-snug text-white">
                          {itemTitle}
                        </figcaption>
                      </div>
                    </div>
                  </div>
                </button>

                {isCustom && onRemoveImageUrl && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveImageUrl(url);
                    }}
                    title="Remove custom image"
                    aria-label={`Remove ${itemTitle}`}
                    className="absolute top-3 left-3 z-10 w-8 h-8 rounded-lg bg-slate-950/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </figure>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {activeLightboxUrl && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxMeta?.title || 'Image preview'}
          onClick={closeLightbox}
        >
          {/* Top Lightbox Bar */}
          <div
            className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-xs text-slate-300 flex items-center gap-2">
                <span className="font-mono tabular-nums">
                  {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                  {String(visibleImages.length).padStart(2, '0')}
                </span>
                {activeLightboxMeta?.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-200 font-medium">
                      {activeLightboxMeta.category}
                    </span>
                  </>
                )}
                {activeLightboxMeta?.subtitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{activeLightboxMeta.subtitle}</span>
                  </>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white truncate mt-0.5">
                {activeLightboxMeta?.title || deriveTitleFromUrl(activeLightboxUrl, lightboxIndex)}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeLightboxMeta?.category && onFilterByCategory && (
                <button
                  type="button"
                  onClick={() => {
                    onFilterByCategory(activeLightboxMeta.category!);
                    closeLightbox();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                >
                  Browse {activeLightboxMeta.category} Jobs
                </button>
              )}
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close image preview"
                className="w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Image Stage */}
          <div
            className="flex-1 min-h-0 max-w-6xl w-full mx-auto my-4 flex items-center justify-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            {visibleImages.length > 1 && (
              <button
                type="button"
                onClick={showPrevious}
                aria-label="Previous image"
                className="absolute left-0 sm:left-2 z-10 w-11 h-11 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="max-h-[75vh] max-w-full flex items-center justify-center px-12 sm:px-16">
              <img
                src={activeLightboxUrl}
                alt={
                  activeLightboxMeta?.title || deriveTitleFromUrl(activeLightboxUrl, lightboxIndex)
                }
                referrerPolicy="no-referrer"
                className="max-h-[75vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/10"
              />
            </div>

            {visibleImages.length > 1 && (
              <button
                type="button"
                onClick={showNext}
                aria-label="Next image"
                className="absolute right-0 sm:right-2 z-10 w-11 h-11 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Subtle Bottom Helper */}
          <div className="text-center text-xs text-slate-400">
            Use arrow keys to navigate or press Esc to close
          </div>
        </div>
      )}
      </div>
    </section>
  );
};
