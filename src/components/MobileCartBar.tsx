import { ShoppingBag } from 'lucide-react';
import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';
import { computeVatAndTotal, formatBDT } from '../lib/dhakaTime.ts';

interface MobileCartBarProps {
  currentPath: string;
  navigate: (to: string) => void;
}

export function MobileCartBar({ currentPath, navigate }: MobileCartBarProps) {
  const { lang, cartCount, cartSubtotal, setCartOpen } = useCafe();

  if (cartCount === 0) return null;
  if (currentPath === '/checkout' || currentPath === '/admin' || currentPath.startsWith('/order/')) {
    return null;
  }

  const { total } = computeVatAndTotal(cartSubtotal, 0);

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-30 border-t border-[#1C1612]/15 bg-[#FAF7F2]/95 backdrop-blur-sm px-4 py-3 shadow-lg print:hidden"
      role="region"
      aria-label={t(lang, 'Active cart summary', 'কার্ট সারাংশ')}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex items-center gap-2.5 text-left min-w-0 min-h-[44px] cursor-pointer"
        >
          <span className="w-10 h-10 rounded-lg bg-[#1A2E4C] text-[#FAF7F2] inline-flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#6B5D52] truncate">
              <span className="tabular-nums font-semibold text-[#1C1612]">{cartCount}</span>{' '}
              {cartCount === 1 ? t(lang, 'item', 'টি আইটেম') : t(lang, 'items', 'টি আইটেম')} ·{' '}
              {t(lang, 'incl. 5% VAT', '৫% ভ্যাটসহ')}
            </p>
            <p className="text-sm font-bold text-[#1C1612] tabular-nums">
              {formatBDT(total, lang)}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-3.5 py-2.5 border border-[#1C1612]/20 text-xs font-semibold text-[#1C1612] rounded-lg hover:bg-[#F3EDE3] transition-colors cursor-pointer min-h-[44px]"
          >
            {t(lang, 'Cart', 'কার্ট')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="px-4 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
          >
            {t(lang, 'Checkout', 'চেকআউট')}
          </button>
        </div>
      </div>
    </div>
  );
}
