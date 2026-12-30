import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { resolveAssetUrl } from '../lib/stageVisuals';

interface RecipeVisualProps {
  src?: string;
  alt: string;
  dietType?: string;
  cuisine?: string;
  className?: string;
}

export function RecipeVisual({ src, alt, dietType, cuisine, className = '' }: RecipeVisualProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveAssetUrl(src);

  if (resolvedSrc && !failed) {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const isHerb = dietType === 'Vegan' || dietType === 'Jain' || dietType === 'Vegetarian';
  const bgClass = isHerb
    ? 'bg-gradient-to-br from-[#E8F1E8] via-[#F2F0E6] to-[#DCE8DC]'
    : 'bg-gradient-to-br from-[#FBECE3] via-[#F5F1E8] to-[#F3DDD0]';
  const accentColor = isHerb ? 'text-[#2D6A4F]' : 'text-[#C85116]';

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center px-6 text-center ${bgClass} ${className}`}
      role="img"
      aria-label={alt}
    >
      <UtensilsCrossed className={`w-8 h-8 mb-3 opacity-80 ${accentColor}`} strokeWidth={1.6} />
      <p className="font-display text-base font-semibold text-[#1C241E] leading-snug line-clamp-2 max-w-[22ch]">
        {alt}
      </p>
      {(cuisine || dietType) && (
        <p className="mt-1.5 text-xs text-[#4F5A51]">
          {[cuisine, dietType].filter(Boolean).join(' · ')}
        </p>
      )}
    </div>
  );
}
