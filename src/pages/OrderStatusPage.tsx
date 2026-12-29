import { Check, Copy } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useCafe } from '../context/CafeContext.tsx';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, t } from '../data/translations.ts';
import { formatBDT, formatDecimalBDT } from '../lib/dhakaTime.ts';
import { getLocalDemoOrder } from '../lib/demoOrders.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type { OrderTrackingRecord } from '../types.ts';

interface OrderStatusPageProps {
  trackingToken: string;
  navigate: (to: string) => void;
}

const PROGRESS_STEPS = [
  'placed',
  'payment_checking',
  'confirmed',
  'preparing',
  'ready',
  'completed',
] as const;

export function OrderStatusPage({ trackingToken, navigate }: OrderStatusPageProps) {
  const { lang, config } = useCafe();
  const [order, setOrder] = useState<OrderTrackingRecord | null>(null);
  const [isLocalDemo, setIsLocalDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!/^[a-f0-9]{32}$/.test(trackingToken)) {
      setNotFound(true);
      setIsLocalDemo(false);
      setLoading(false);
      return;
    }

    const localOrder = getLocalDemoOrder(trackingToken);
    if (localOrder) {
      setOrder(localOrder);
      setIsLocalDemo(true);
      setNotFound(false);
      setLoading(false);
      return;
    }

    setIsLocalDemo(false);
    const path = `orderTracking/${trackingToken}`;
    const unsubscribe = onSnapshot(
      doc(db, 'orderTracking', trackingToken),
      (snap) => {
        if (!snap.exists()) {
          setNotFound(true);
          setOrder(null);
        } else {
          setNotFound(false);
          setOrder(snap.data() as OrderTrackingRecord);
        }
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          setNotFound(true);
        }
      }
    );

    return unsubscribe;
  }, [trackingToken]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#6B5D52]">
        {t(lang, 'Loading your order status...', 'অর্ডারের অবস্থা লোড হচ্ছে...')}
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1612]">
          {t(lang, 'Order not found', 'অর্ডারটি পাওয়া যায়নি')}
        </h1>
        <p className="text-sm text-[#6B5D52]">
          {t(
            lang,
            'This private tracking link may be incomplete. Call 01755-617097 if you need help with your order.',
            'এই ট্র্যাকিং লিংকটি সঠিক নয়। সহায়তার জন্য ০১৭৫৫-৬১৭০৯৭ নম্বরে কল করুন।'
          )}
        </p>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="px-5 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg cursor-pointer"
        >
          {t(lang, 'Back to Menu', 'মেনুতে ফিরুন')}
        </button>
      </div>
    );
  }

  const currentIdx = PROGRESS_STEPS.indexOf(
    order.orderStatus as (typeof PROGRESS_STEPS)[number]
  );
  const statusLabel = ORDER_STATUS_LABELS[order.orderStatus]?.[lang] || order.orderStatus;
  const paymentLabel = PAYMENT_STATUS_LABELS[order.paymentStatus]?.[lang] || order.paymentStatus;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#1C1612]/10">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
            {t(lang, 'Private Order Link', 'ব্যক্তিগত অর্ডার লিংক')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] mt-1 tabular-nums">
            {t(lang, 'Order', 'অর্ডার')} #{order.orderCode}
          </h1>
          <p className="text-sm text-[#3D342C] mt-1">
            {t(lang, 'Status:', 'অবস্থা:')} <strong>{statusLabel}</strong> · {paymentLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1C1612]/20 text-xs font-semibold text-[#1C1612] hover:bg-[#F3EDE3] cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#2F5238]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? t(lang, 'Link copied', 'লিংক কপি হয়েছে') : t(lang, 'Save private link', 'লিংক কপি করুন')}</span>
        </button>
      </div>

      {isLocalDemo && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#A66B24]/15 border border-[#A66B24]/35 text-xs text-[#1C1612] space-y-1"
        >
          <p className="font-bold">
            {t(
              lang,
              'Local browser demo order — no real money charged',
              'লোকাল ব্রাউজার ডেমো অর্ডার — কোনো আসল টাকা কাটা হয়নি'
            )}
          </p>
          <p className="text-[#3D342C]">
            {t(
              lang,
              'Saved privately in this browser’s localStorage because this static demo runs without a backend server. Do not send real money.',
              'ব্যাকএন্ড ছাড়া স্ট্যাটিক ডেমো মোডে চলায় এই অর্ডারটি শুধুমাত্র আপনার ব্রাউজারে সেভ করা হয়েছে। আসল টাকা পাঠাবেন না।'
            )}
          </p>
        </div>
      )}

      {/* Status Timeline */}
      {order.orderStatus === 'cancelled' ? (
        <div className="p-5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/25 text-sm text-[#991B1B]">
          <p className="font-semibold">{t(lang, 'This order was cancelled', 'এই অর্ডারটি বাতিল করা হয়েছে')}</p>
          <p className="mt-1">
            {t(
              lang,
              `If you already sent a payment, please call ${config.phone} for assistance.`,
              `ইতিমধ্যে পেমেন্ট করে থাকলে সহায়তার জন্য ${config.phone} নম্বরে কল করুন।`
            )}
          </p>
        </div>
      ) : (
        <div className="p-5 sm:p-6 bg-[#F3EDE3]/60 border border-[#1C1612]/10 rounded-xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B5D52]">
            {t(lang, 'Live Kitchen Progress', 'লাইভ অগ্রগতি')}
          </p>
          <ol className="space-y-3">
            {PROGRESS_STEPS.map((step, idx) => {
              const reached = currentIdx >= idx;
              const isCurrent = order.orderStatus === step;
              const label = ORDER_STATUS_LABELS[step]?.[lang] || step;

              return (
                <li key={step} className="flex items-center gap-3 text-sm">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 tabular-nums ${
                      reached
                        ? 'bg-[#1A2E4C] text-[#FAF7F2]'
                        : 'bg-[#FAF7F2] border border-[#1C1612]/20 text-[#6B5D52]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={
                      isCurrent
                        ? 'font-bold text-[#1C1612]'
                        : reached
                        ? 'font-medium text-[#1C1612]'
                        : 'text-[#6B5D52]'
                    }
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>

          {order.paymentStatus === 'payment_checking' && (
            <p className="text-xs text-[#3D342C] pt-3 border-t border-[#1C1612]/10">
              {t(
                lang,
                'Demo / test mode order — marked "Payment checking / demo". No real money was charged and no live payment gateway is connected.',
                'ডেমো / টেস্ট মোড অর্ডার — অবস্থা "পেমেন্ট যাচাই চলছে (ডেমো)"। কোনো আসল টাকা কাটা হয়নি এবং কোনো লাইভ পেমেন্ট গেটওয়ে যুক্ত নেই।'
              )}
            </p>
          )}
          {order.paymentStatus === 'rejected' && (
            <p className="text-xs text-[#991B1B] font-medium pt-3 border-t border-[#1C1612]/10">
              {t(
                lang,
                `Payment could not be matched in our account. Please call ${config.phone} or check at the counter.`,
                `অ্যাকাউন্টে পেমেন্ট মেলেনি। অনুগ্রহ করে ${config.phone} নম্বরে কল করুন।`
              )}
            </p>
          )}
        </div>
      )}

      {/* Order Summary */}
      <div className="p-5 sm:p-6 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-4">
        <div className="flex flex-wrap justify-between gap-2 text-xs text-[#6B5D52]">
          <span>
            {order.orderType === 'dine_in'
              ? `${t(lang, 'Dine-in · Table', 'ডাইন-ইন · টেবিল')} ${order.tableNumber || ''}`
              : order.orderType === 'pickup'
              ? `${t(lang, 'Pickup', 'পিকআপ')} · ${order.pickupTime || ''}`
              : `${t(lang, 'Delivery', 'ডেলিভারি')} · ${order.deliveryAreaName || ''}`}
          </span>
          <span>{paymentLabel}</span>
        </div>

        <div className="space-y-2.5 divide-y divide-[#1C1612]/10">
          {order.items.map((item, i) => (
            <div key={`${item.menuItemId}-${i}`} className="pt-2.5 first:pt-0 flex justify-between text-sm">
              <div>
                <span className="tabular-nums font-medium">{item.quantity}×</span> {item.name}
                {item.selectedOption && (
                  <span className="text-xs text-[#6B5D52]"> ({item.selectedOption})</span>
                )}
              </div>
              <span className="tabular-nums font-semibold">{formatBDT(item.lineTotal, lang)}</span>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#1C1612]/15 space-y-1.5 text-sm">
          <div className="flex justify-between text-[#3D342C]">
            <span>{t(lang, 'Subtotal', 'উপ-মোট')}</span>
            <span className="tabular-nums">{formatBDT(order.subtotal, lang)}</span>
          </div>
          {typeof order.vatAmount === 'number' && order.vatAmount > 0 && (
            <div className="flex justify-between text-[#3D342C]">
              <span>{t(lang, 'VAT (5%)', 'ভ্যাট (৫%)')}</span>
              <span className="tabular-nums">{formatDecimalBDT(order.vatAmount)}</span>
            </div>
          )}
          {order.deliveryFee > 0 && (
            <div className="flex justify-between text-[#3D342C]">
              <span>{t(lang, 'Delivery fee', 'ডেলিভারি চার্জ')}</span>
              <span className="tabular-nums">{formatBDT(order.deliveryFee, lang)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-[#1C1612] text-base pt-1">
            <span>{t(lang, 'Total', 'সর্বমোট')}</span>
            <span className="tabular-nums">{formatBDT(order.total, lang)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
