import { useState } from 'react';
import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';
import { createLocalDemoReservation, isApiUnavailableResponse } from '../lib/demoOrders.ts';
import { getDhakaClock } from '../lib/dhakaTime.ts';

export function ReservePage() {
  const { lang, config } = useCafe();
  const dhakaToday = getDhakaClock().formattedDate;

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [date, setDate] = useState(dhakaToday);
  const [time, setTime] = useState('19:30');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [isLocalDemo, setIsLocalDemo] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanPhone = customerPhone.replace(/[\s\-()]/g, '');
    if (!/^(\+?88)?01[3-9][0-9]{8}$/.test(cleanPhone)) {
      setErrorMsg(
        t(
          lang,
          'Please enter a valid Bangladeshi mobile number (e.g. 01755617097).',
          'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।'
        )
      );
      return;
    }

    setSubmitting(true);
    const payload = {
      customerName: customerName.trim(),
      customerPhone: cleanPhone,
      partySize,
      date,
      time,
      note: note.trim() || undefined,
    };

    const runLocalFallback = () => {
      const localRes = createLocalDemoReservation(payload);
      if (!localRes.ok) {
        setErrorMsg(localRes.error);
        return;
      }
      setIsLocalDemo(true);
      setConfirmedId(localRes.reservationId);
    };

    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (isApiUnavailableResponse(res)) {
        runLocalFallback();
        return;
      }

      const data = (await res.json()) as { reservationId?: string; error?: string };
      if (!res.ok || !data.reservationId) {
        setErrorMsg(data.error || t(lang, 'Could not submit reservation.', 'রিজার্ভেশন জমা হয়নি।'));
        return;
      }

      setIsLocalDemo(false);
      setConfirmedId(data.reservationId);
    } catch {
      runLocalFallback();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
            {t(lang, 'Table Booking', 'টেবিল রিজার্ভেশন')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] leading-tight">
            {t(lang, 'Reserve a table at K-Klock Cafe', 'কে-ক্লক ক্যাফেতে টেবিল বুক করুন')}
          </h1>
          <p className="text-sm text-[#3D342C] leading-relaxed">
            {t(
              lang,
              'Send a table request for family dinners, small gatherings, or quiet coffee meetings. Our staff will confirm by phone.',
              'পারিবারিক ডিনার বা আড্ডার জন্য টেবিল বুকিং অনুরোধ পাঠান। আমাদের টিম ফোনে আপনার বুকিং নিশ্চিত করবে।'
            )}
          </p>

          <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
            <img
              src="/assets/aistudio/PIC_OF_THE_RESTAURANT_ROOM_323051ae.jpg"
              alt="K-Klock Cafe seating area"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          <p className="text-xs text-[#6B5D52]">
            {t(lang, 'Need an immediate table?', 'তাৎক্ষণিক টেবিলের প্রয়োজন?')}{' '}
            <a
              href={`tel:${config.phone.replace(/[^+\d]/g, '')}`}
              className="font-semibold text-[#1C1612] underline underline-offset-4 tabular-nums"
            >
              {config.phone}
            </a>
          </p>
        </div>

        <div className="lg:col-span-7 bg-[#F3EDE3]/70 border border-[#1C1612]/10 rounded-xl p-6 sm:p-8">
          {confirmedId ? (
            <div className="space-y-4 py-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5238]">
                {t(lang, 'Request Received', 'অনুরোধ গৃহীত হয়েছে')}
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#1C1612]">
                {t(lang, 'Thank you, we have your request.', 'ধন্যবাদ, আপনার অনুরোধ পৌঁছেছে।')}
              </h2>
              <p className="text-sm text-[#3D342C] leading-relaxed">
                {isLocalDemo
                  ? t(
                      lang,
                      `Demo mode: your request for ${partySize} guest(s) on ${date} at ${time} was saved locally in this browser only (no backend server connected). To actually book a table, please call ${config.phone}.`,
                      `ডেমো মোড: ${date} তারিখে ${time} সময়ে ${partySize} জনের অনুরোধটি শুধুমাত্র আপনার ব্রাউজারে সেভ হয়েছে। আসল বুকিংয়ের জন্য ${config.phone} নম্বরে কল করুন।`
                    )
                  : t(
                      lang,
                      `We received your reservation request for ${partySize} guest(s) on ${date} at ${time}. Our counter team will call ${customerPhone} shortly to confirm.`,
                      `${date} তারিখে ${time} সময়ে ${partySize} জনের জন্য আপনার অনুরোধ আমরা পেয়েছি। আমাদের টিম শীঘ্রই ${customerPhone} নম্বরে কল করে নিশ্চিত করবে।`
                    )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmedId(null);
                  setIsLocalDemo(false);
                  setNote('');
                }}
                className="px-5 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg cursor-pointer"
              >
                {t(lang, 'Make another request', 'আরেকটি অনুরোধ পাঠান')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
                {t(lang, 'Reservation Details', 'রিজার্ভেশনের তথ্য')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1C1612] mb-1">
                    {t(lang, 'Your Name', 'আপনার নাম')}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t(lang, 'e.g. Nusrat Jahan', 'যেমন নুসরাত জাহান')}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1612] mb-1">
                    {t(lang, 'Mobile Number', 'মোবাইল নম্বর')}
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm tabular-nums min-h-[44px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1C1612] mb-1">
                    {t(lang, 'Guests', 'অতিথি সংখ্যা')}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={30}
                    value={partySize}
                    onChange={(e) => setPartySize(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm tabular-nums min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1612] mb-1">
                    {t(lang, 'Date', 'তারিখ')}
                  </label>
                  <input
                    type="date"
                    required
                    min={dhakaToday}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm tabular-nums min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1612] mb-1">
                    {t(lang, 'Time (Dhaka)', 'সময় (ঢাকা)')}
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm tabular-nums min-h-[44px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1612] mb-1">
                  {t(lang, 'Special Request (optional)', 'বিশেষ অনুরোধ (ঐচ্ছিক)')}
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t(lang, 'Sofa booth preference, birthday seating, high chair...', 'সোফা বুথ বা বিশেষ কোনো আসন...')}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#991B1B]/10 border border-[#991B1B]/25 text-xs text-[#991B1B] font-medium">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] disabled:opacity-50 transition-colors cursor-pointer min-h-[46px]"
              >
                {submitting
                  ? t(lang, 'Sending request...', 'অনুরোধ পাঠানো হচ্ছে...')
                  : t(lang, 'Request Table', 'টেবিল রিকোয়েস্ট পাঠান')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
