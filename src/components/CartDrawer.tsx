import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';
import { computeVatAndTotal, formatBDT, formatDecimalBDT } from '../lib/dhakaTime.ts';
import { DishImage } from './DishImage.tsx';

interface CartDrawerProps {
  navigate: (to: string) => void;
}

export function CartDrawer({ navigate }: CartDrawerProps) {
  const {
    lang,
    cart,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    prefilledTable,
  } = useCafe();

  if (!cartOpen) return null;

  const { vatAmount, total } = computeVatAndTotal(cartSubtotal, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Order bag">
      <div
        className="fixed inset-0 bg-[#1C1612]/40 backdrop-blur-[1px]"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full flex flex-col border-l border-[#1C1612]/15 shadow-xl">
        <div className="px-5 py-4 border-b border-[#1C1612]/10 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
              {t(lang, 'Your Order', 'আপনার অর্ডার')}
            </h2>
            {prefilledTable && (
              <p className="text-xs text-[#6B5D52] mt-0.5">
                {t(lang, `Table ${prefilledTable} selected`, `টেবিল ${prefilledTable} নির্বাচিত`)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-[#F3EDE3] text-[#1C1612]"
            aria-label={t(lang, 'Close order drawer', 'বন্ধ করুন')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-12 h-12 rounded-full bg-[#F3EDE3] flex items-center justify-center mb-3 text-[#6B5D52]">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <p className="font-serif text-xl font-semibold text-[#1C1612]">
                {t(lang, 'Your order bag is empty', 'আপনার ব্যাগে কোনো আইটেম নেই')}
              </p>
              <p className="text-sm text-[#6B5D52] mt-1 max-w-xs">
                {t(
                  lang,
                  'Explore our kitchen dishes and add priced items to place a dine-in, pickup, or delivery order.',
                  'আমাদের মেনু থেকে পছন্দের খাবার বেছে নিয়ে অর্ডার করুন।'
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/menu');
                }}
                className="mt-5 px-5 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-medium rounded-lg hover:bg-[#14233B] transition-colors"
              >
                {t(lang, 'Browse Menu', 'মেনু দেখুন')}
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 pb-4 border-b border-[#1C1612]/10 last:border-b-0"
              >
                <DishImage
                  src={item.imageUrl}
                  alt={item.name}
                  itemName={item.name}
                  className="w-16 h-16 rounded-lg shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1C1612] truncate">
                      {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      className="text-[#6B5D52] hover:text-[#991B1B] p-1 -m-1"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.selectedOption && (
                    <p className="text-xs text-[#6B5D52] mt-0.5">{item.selectedOption}</p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#1C1612]/15 rounded-lg bg-[#F3EDE3]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, item.quantity - 1)}
                        className="w-10 h-10 inline-flex items-center justify-center text-[#1C1612] hover:bg-[#E7DEC9] rounded-l-lg cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, item.quantity + 1)}
                        className="w-10 h-10 inline-flex items-center justify-center text-[#1C1612] hover:bg-[#E7DEC9] rounded-r-lg cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold text-[#1C1612] tabular-nums">
                      {formatBDT(item.unitPrice * item.quantity, lang)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t border-[#1C1612]/10 bg-[#F3EDE3] space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#3D342C]">{t(lang, 'Subtotal', 'উপ-মোট')}</span>
              <span className="font-medium text-[#1C1612] tabular-nums">
                {formatBDT(cartSubtotal, lang)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#3D342C]">{t(lang, 'VAT (5%)', 'ভ্যাট (৫%)')}</span>
              <span className="font-medium text-[#1C1612] tabular-nums">
                {formatDecimalBDT(vatAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm pt-2 border-t border-[#1C1612]/10">
              <span className="font-semibold text-[#1C1612]">{t(lang, 'Estimated Total', 'সম্ভাব্য সর্বমোট')}</span>
              <span className="font-bold text-base text-[#1C1612] tabular-nums">
                {formatBDT(total, lang)}
              </span>
            </div>
            <p className="text-xs text-[#6B5D52]">
              {t(
                lang,
                'Total is rounded to the nearest taka. Delivery fee (if selected) is added at checkout.',
                'সর্বমোট নিকটতম টাকায় রাউন্ড করা হয়েছে। ডেলিভারি চার্জ প্রযোজ্য হলে চেকআউটে যুক্ত হবে।'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
              className="w-full py-3 px-4 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
            >
              {t(lang, 'Continue to Checkout', 'চেকআউটে যান')}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
