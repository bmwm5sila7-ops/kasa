import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
}

export function ProductVisual({ src, alt, className = 'w-full h-32' }: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-[#0F1B33] to-[#080F1F] border border-slate-800/70 rounded-lg flex flex-col items-center justify-center gap-1.5 text-slate-500 p-2`}
        aria-label={alt}
      >
        <Package className="w-6 h-6 text-sky-400/60" />
        <span className="text-[11px] font-medium text-slate-400 text-center line-clamp-1 px-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`${className} rounded-lg overflow-hidden bg-[#070D1A] border border-slate-800/70`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
