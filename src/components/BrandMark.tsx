import { useState } from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const heightClass =
    size === 'sm' ? 'h-11 sm:h-12' : size === 'lg' ? 'h-16' : 'h-14';

  if (imgFailed) {
    return (
      <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <span className="w-8 h-8 rounded-lg bg-[#137C58] text-white text-sm font-bold flex items-center justify-center">
          S
        </span>
        <span className="text-lg font-bold tracking-tight text-[#18352D]">
          Split<span className="text-[#137C58]">Smart</span>
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center whitespace-nowrap shrink-0">
      <img
        src="/assets/aistudio/SplitSmart_Group_Budgeting_Logo_3122b35c.png"
        alt="SplitSmart — Smart Group Budgeting for Students"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${heightClass} w-auto max-w-none object-contain mix-blend-multiply select-none`}
      />
    </span>
  );
}
