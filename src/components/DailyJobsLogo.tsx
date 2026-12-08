import React from 'react';

export const DAILY_JOBS_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-03_at_15.47.17_52de2f33.jpeg';

interface DailyJobsLogoProps {
  brandName?: string;
  tagline?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const DailyJobsLogo: React.FC<DailyJobsLogoProps> = ({
  brandName = 'Daily Jobs',
  tagline = 'Connecting Careers',
  size = 'md',
  showText = true,
}) => {
  const imgSize =
    size === 'lg'
      ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl'
      : size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : 'w-11 h-11 rounded-xl';
  const titleSize =
    size === 'lg' ? 'text-xl sm:text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <span
        className={`${imgSize} inline-flex items-center justify-center overflow-hidden bg-[#F7F7F5] border border-slate-200/80 shadow-xs shrink-0`}
      >
        <img
          src={DAILY_JOBS_LOGO_SRC}
          alt="Daily Jobs — Connecting Careers logo"
          className="w-full h-full object-contain scale-110"
        />
      </span>
      {showText && (
        <span className="flex flex-col text-left leading-none">
          <span
            className={`${titleSize} font-extrabold tracking-tight text-[#0B224B] whitespace-nowrap`}
          >
            {brandName}
          </span>
          {tagline && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mt-0.5 whitespace-nowrap">
              {tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
