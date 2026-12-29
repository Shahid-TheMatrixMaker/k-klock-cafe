import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';
import { getDhakaOpenStatus } from '../lib/dhakaTime.ts';

export function AboutPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, config } = useCafe();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <div className="space-y-4">
        <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
          {t(lang, 'About K-Klock Cafe', 'কে-ক্লক ক্যাফে সম্পর্কে')}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1C1612] leading-tight text-balance">
          {t(lang, 'Serving good food is an Ibadah.', 'উত্তম খাবার পরিবেশন একটি ইবাদত।')}
        </h1>
        <p className="text-base text-[#3D342C] leading-relaxed">
          {t(
            lang,
            'Located in Sector 6, Uttara, Dhaka, K-Klock Cafe is an independent neighborhood cafe and bistro serving comforting plates from morning through dinner—from classic sandwiches and creamy soups to pasta, grilled steaks, seafood, and signature rice bowls.',
            'ঢাকার উত্তরা সেক্টর ৬-এ অবস্থিত কে-ক্লক ক্যাফে একটি স্বাধীন ক্যাফে ও বিস্ত্রো। সকাল থেকে রাত পর্যন্ত এখানে পরিবেশিত হয় স্যান্ডউইচ, স্যুপ, পাস্তা, গ্রিলড স্টেক, সিফুড ও সিগনেচার রাইস বোল।'
          )}
        </p>
      </div>

      <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
        <img
          src="/assets/aistudio/PIC_OF_THE_RESTAURANT_ROOM_323051ae.jpg"
          alt="K-Klock Cafe interior dining room in Uttara"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
        <div className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
            {t(lang, 'Honest kitchen standards', 'সৎ ও পরিচ্ছন্ন রান্না')}
          </h2>
          <p className="text-sm text-[#3D342C] leading-relaxed">
            {t(
              lang,
              'Every dish is cooked to order with clean ingredients and transparent pricing. We take pride in welcoming guests as neighbors rather than rushing tables.',
              'প্রতিটি খাবার অর্ডারের পর তাজা উপাদানে তৈরি করা হয়। আমরা প্রতিটি অতিথিকে আন্তরিক আতিথেয়তার সাথে স্বাগত জানাই।'
            )}
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
            {t(lang, 'Visit or order direct', 'সরাসরি আসুন বা অর্ডার করুন')}
          </h2>
          <p className="text-sm text-[#3D342C] leading-relaxed">
            {config.address}
            {!config.addressConfirmed ? ` (${t(lang, 'to be confirmed', 'নিশ্চিতকরণের অপেক্ষায়')})` : ''}.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/menu')}
              className="px-4 py-2 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t(lang, 'See Menu', 'মেনু দেখুন')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/reserve')}
              className="px-4 py-2 border border-[#1C1612]/20 text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t(lang, 'Reserve a Table', 'টেবিল বুক করুন')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { lang, config } = useCafe();
  const openStatus = getDhakaOpenStatus(config, lang);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="pb-6 border-b border-[#1C1612]/10">
        <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
          {t(lang, 'Get in Touch', 'যোগাযোগ')}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] mt-1">
          {t(lang, 'Contact & Location', 'ঠিকানা ও যোগাযোগ')}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl p-6">
          <div>
            <p className="text-xs font-semibold text-[#6B5D52]">{t(lang, 'Address', 'ঠিকানা')}</p>
            <p className="text-sm font-medium text-[#1C1612] mt-1">{config.address}</p>
            {!config.addressConfirmed && (
              <p className="text-xs text-[#6B5D52] mt-0.5">
                {t(lang, 'Exact address details to be confirmed by owner', 'বিস্তারিত ঠিকানা মালিক কর্তৃক নিশ্চিত করা হবে')}
              </p>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-[#6B5D52]">{t(lang, 'Phone', 'ফোন')}</p>
            <a
              href={`tel:${config.phone.replace(/[^+\d]/g, '')}`}
              className="text-base font-semibold text-[#1C1612] tabular-nums hover:underline underline-offset-4 mt-1 inline-block"
            >
              {config.phone}
            </a>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#6B5D52]">{t(lang, 'Opening Hours', 'খোলা থাকার সময়')}</p>
            <p className="text-sm font-semibold text-[#1C1612] mt-1">{openStatus.label}</p>
            <p className="text-xs text-[#6B5D52] mt-0.5">{openStatus.detail}</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#6B5D52]">Facebook</p>
            <a
              href={config.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-[#1A2E4C] hover:underline underline-offset-4 mt-1 inline-block"
            >
              {config.facebookUrl}
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 min-h-[340px] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
          <iframe
            title="K-Klock Cafe Location Map"
            src="https://www.openstreetmap.org/export/embed.html?bbox=90.3910%2C23.8695%2C90.4080%2C23.8815&layer=mapnik&marker=23.8759%2C90.3995"
            className="w-full h-full min-h-[340px] border-0"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'privacy' | 'terms' | 'refund' }) {
  const { lang, config } = useCafe();

  const titles = {
    privacy: t(lang, 'Privacy Policy', 'গোপনীয়তা নীতি'),
    terms: t(lang, 'Terms of Service', 'ব্যবহারের শর্তাবলী'),
    refund: t(lang, 'Refund & Cancellation Policy', 'রিফান্ড ও বাতিলকরণ নীতিমালা'),
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div className="p-4 rounded-xl bg-[#F3EDE3] border border-[#A66B24]/30 text-xs text-[#3D342C]">
        <strong>{t(lang, 'Draft for Owner Review:', 'মালিকের পর্যালোচনার জন্য খসড়া:')}</strong>{' '}
        {t(
          lang,
          'This policy document is a draft template prepared for K-Klock Cafe and should be reviewed and finalized by the owner before public launch.',
          'এই নীতিমালাটি কে-ক্লক ক্যাফের জন্য একটি খসড়া টেমপ্লেট; চূড়ান্ত প্রকাশের আগে মালিকের পর্যালোচনা প্রয়োজন।'
        )}
      </div>

      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612]">
        {titles[type]}
      </h1>

      {type === 'privacy' && (
        <div className="space-y-4 text-sm text-[#3D342C] leading-relaxed">
          <p>
            {config.cafeName} collects only the information needed to prepare and deliver your food
            order or confirm your table reservation: your name, Bangladeshi mobile number, table or
            delivery address, and any payment reference you submit for manual verification.
          </p>
          <p>
            Your phone number, delivery address, and Transaction ID are visible only to authorized
            cafe staff for order fulfillment and payment reconciliation. Public order tracking links
            display only your order status and items without personal contact details.
          </p>
          <p>
            We never ask for your bKash or Nagad PIN, OTP, or banking password. For questions about
            your order data, call {config.phone}.
          </p>
        </div>
      )}

      {type === 'terms' && (
        <div className="space-y-4 text-sm text-[#3D342C] leading-relaxed">
          <p>
            Orders placed through {config.cafeName} are subject to kitchen availability and current
            Dhaka operating hours. Items listed with &ldquo;Price coming soon&rdquo; cannot be ordered
            online until pricing is published by the cafe.
          </p>
          <p>
            For manual mobile banking (bKash, Nagad) and bank transfers, orders enter &ldquo;Payment
            checking&rdquo; and are confirmed once our staff verifies receipt of funds in the cafe
            account. Duplicate or invalid Transaction IDs will be rejected.
          </p>
        </div>
      )}

      {type === 'refund' && (
        <div className="space-y-4 text-sm text-[#3D342C] leading-relaxed">
          <p>
            You may request to cancel an order before kitchen preparation begins by calling{' '}
            {config.phone} with your order code. Once food preparation has started, cancellations
            may not be possible.
          </p>
          <p>
            If a verified bKash, Nagad, or bank transfer order is cancelled by the cafe due to item
            unavailability or rejected due to duplicate/mismatched transfer, verified overpayments or
            approved refunds are returned manually via the original payment channel after staff
            confirmation.
          </p>
        </div>
      )}
    </div>
  );
}
