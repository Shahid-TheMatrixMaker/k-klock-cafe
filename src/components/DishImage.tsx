import { useState } from 'react';

interface DishImageProps {
  src?: string;
  alt: string;
  itemName: string;
  className?: string;
  priority?: boolean;
}

export function DishImage({ src, alt, itemName, className = '', priority = false }: DishImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-[#EFE7DA] border border-[#1C1612]/10 flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      >
        <img
          src="/assets/aistudio/Logo_a7f88cb9.jpg"
          alt="K-Klock Cafe"
          className="w-12 h-12 rounded-full object-cover opacity-80 mb-3"
          referrerPolicy="no-referrer"
        />
        <span className="font-serif text-lg font-semibold text-[#1C1612] leading-snug line-clamp-2">
          {itemName}
        </span>
        <span className="text-xs text-[#6B5D52] mt-1">K-Klock Cafe Kitchen</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
