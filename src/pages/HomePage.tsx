import { ArrowRight, Clock, MapPin, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DishImage } from '../components/DishImage.tsx';
import { useCafe } from '../context/CafeContext.tsx';
import { CATEGORY_LABELS, t } from '../data/translations.ts';
import { formatItemPrice, getDhakaClock, getDhakaOpenStatus } from '../lib/dhakaTime.ts';

interface HomePageProps {
  navigate: (to: string) => void;
}

export function HomePage({ navigate }: HomePageProps) {
  const { lang, setLang, config, menuItems, addToCart, setCartOpen } = useCafe();
  const [clock, setClock] = useState(() => getDhakaClock());

  useEffect(() => {
    const id = window.setInterval(() => setClock(getDhakaClock()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const openStatus = getDhakaOpenStatus(config, lang);
  const popularItems = menuItems.filter((item) => item.popular).slice(0, 6);

  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 lg:pt-10 lg:pb-16">
        {/* Quiet Dhaka Clock & Language Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#1C1612]/10 text-xs text-[#6B5D52]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[#1C1612] font-medium tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#A66B24]" aria-hidden="true" />
              {clock.formattedTime} · {t(lang, 'Dhaka', 'ঢাকা')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? clock.mealLabel.bn : clock.mealLabel.en}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#1C1612] font-medium">{openStatus.label}</span>
          </div>

          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="text-xs font-medium text-[#1A2E4C] hover:underline underline-offset-4 cursor-pointer"
            >
              {lang === 'en' ? 'বাংলায় দেখুন' : 'View in English'}
            </button>
          </div>
        </div>

        {/* Asymmetric Split Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div className="space-y-5">
              <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
                {t(lang, 'Sector 6, Uttara · Dhaka', 'সেক্টর ৬, উত্তরা · ঢাকা')}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1C1612] leading-[1.08] text-balance">
                {t(
                  lang,
                  'Warm plates, fresh coffee, and an unhurried table.',
                  'তাজা কফি, ঘরোয়া পরিবেশ ও যত্নে তৈরি খাবার।'
                )}
              </h1>
              <p className="text-base text-[#3D342C] leading-relaxed max-w-md">
                {t(
                  lang,
                  'From morning sandwiches and soups to grilled steaks, pasta, seafood, and signature rice bowls—prepared honestly from breakfast through dinner.',
                  'সকালের স্যান্ডউইচ ও স্যুপ থেকে শুরু করে গ্রিলড স্টেক, পাস্তা, সিফুড ও রাইস বোল—সকাল থেকে রাত পর্যন্ত সততার সাথে পরিবেশিত।'
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/menu')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
                >
                  <span>{t(lang, 'Order now', 'অর্ডার করুন')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/menu')}
                  className="inline-flex items-center px-6 py-3 border border-[#1C1612]/25 text-[#1C1612] text-sm font-semibold rounded-lg hover:bg-[#F3EDE3] transition-colors cursor-pointer min-h-[44px]"
                >
                  {t(lang, 'See menu', 'মেনু দেখুন')}
                </button>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#1C1612]/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#6B5D52]">{t(lang, "Today's hours", 'আজকের সময়সূচি')}</p>
                <p className="font-semibold text-[#1C1612] mt-0.5">{openStatus.label}</p>
                <p className="text-xs text-[#6B5D52] mt-0.5">{openStatus.detail}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B5D52]">{t(lang, 'Dining & Takeaway', 'ডাইনিং ও টেকঅ্যাওয়ে')}</p>
                <p className="font-semibold text-[#1C1612] mt-0.5 tabular-nums">{config.phone}</p>
                <button
                  type="button"
                  onClick={() => navigate('/reserve')}
                  className="text-xs text-[#1A2E4C] font-medium hover:underline underline-offset-4 mt-0.5 cursor-pointer"
                >
                  {t(lang, 'Request a table reservation →', 'টেবিল রিজার্ভ করুন →')}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
              <img
                src="/assets/aistudio/Cover_Photo_5634a0db.jpg"
                alt="Freshly served meals on a wooden table at K-Klock Cafe in Uttara, Dhaka"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Popular Items Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1C1612]/10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
              {t(lang, 'From the Kitchen', 'কিচেন থেকে')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] mt-1">
              {t(lang, 'Popular Plates', 'জনপ্রিয় পদসমূহ')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/menu')}
            className="text-sm font-semibold text-[#1A2E4C] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t(lang, 'Full menu', 'সম্পূর্ণ মেনু')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {popularItems.map((item) => {
            const catLabel = CATEGORY_LABELS[item.category]?.[lang] || item.category;
            const canQuickAdd =
              !item.soldOut &&
              item.orderable !== false &&
              item.price > 0 &&
              (!item.options || item.options.length === 0);

            return (
              <article
                key={item.id}
                className="group flex flex-col border border-[#1C1612]/10 rounded-xl overflow-hidden bg-[#FAF7F2] hover:border-[#1C1612]/25 transition-colors"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE7DA]">
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    itemName={item.name}
                    className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B5D52]">
                      <span>{catLabel}</span>
                      {item.soldOut && (
                        <span className="font-semibold text-[#991B1B]">
                          {t(lang, 'Sold out', 'শেষ হয়ে গেছে')}
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#1C1612] mt-1">
                      {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                    </h3>
                    {item.description && (
                      <p className="text-sm text-[#3D342C] mt-1.5 line-clamp-2 leading-relaxed">
                        {lang === 'bn' && item.descriptionBn ? item.descriptionBn : item.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#1C1612]/10 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#1C1612] tabular-nums">
                      {formatItemPrice(item, lang)}
                    </span>

                    {canQuickAdd ? (
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(item, 1);
                          setCartOpen(true);
                        }}
                        className="px-4 py-2.5 text-xs font-semibold bg-[#1A2E4C] text-[#FAF7F2] rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
                      >
                        {t(lang, 'Add to cart', 'কার্টে যোগ করুন')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate('/menu')}
                        className="text-xs font-semibold text-[#1A2E4C] hover:underline underline-offset-4 cursor-pointer min-h-[44px] px-2"
                      >
                        {t(lang, 'View in menu', 'মেনুতে দেখুন')}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Cafe Story & Interior Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1C1612]/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
              <img
                src="/assets/aistudio/PIC_OF_THE_RESTAURANT_ROOM_323051ae.jpg"
                alt="Inside the dining room at K-Klock Cafe in Uttara, Dhaka"
                loading="lazy"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
              {t(lang, 'Our Principle', 'আমাদের মূলমন্ত্র')}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] leading-tight text-balance">
              {t(lang, 'Serving good food is an Ibadah.', 'উত্তম খাবার পরিবেশন একটি ইবাদত।')}
            </h2>
            <p className="text-base text-[#3D342C] leading-relaxed">
              {t(
                lang,
                'At K-Klock Cafe, every plate—whether a quiet morning sandwich or a family dinner around grilled dory and pasta—starts with honest ingredients and sincere care. We believe hospitality is a trust.',
                'কে-ক্লক ক্যাফেতে প্রতিটি খাবার—সকালের হালকা নাশতা হোক বা সন্ধ্যার পাস্তা ও সিফুড—সৎ উপাদান ও আন্তরিক যত্নে তৈরি হয়।'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="px-5 py-2.5 border border-[#1C1612]/25 text-sm font-semibold text-[#1C1612] rounded-lg hover:bg-[#F3EDE3] transition-colors cursor-pointer"
              >
                {t(lang, 'Read our story', 'আমাদের গল্প পড়ুন')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/reserve')}
                className="text-sm font-semibold text-[#1A2E4C] hover:underline underline-offset-4 cursor-pointer"
              >
                {t(lang, 'Book a table →', 'টেবিল বুক করুন →')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Location, Map & Contact Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1C1612]/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
                {t(lang, 'Visit K-Klock Cafe', 'ঠিকানা ও যোগাযোগ')}
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#1C1612]">
                {t(lang, 'Find us in Uttara', 'উত্তরায় আমাদের অবস্থান')}
              </h2>

              <div className="space-y-4 pt-2 text-sm text-[#3D342C]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#1A2E4C] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[#1C1612]">{config.address}</p>
                    {!config.addressConfirmed && (
                      <p className="text-xs text-[#6B5D52] mt-0.5">
                        {t(lang, 'Exact pin to be confirmed by owner', 'সঠিক অবস্থান মালিক কর্তৃক নিশ্চিত করা হবে')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#1A2E4C] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[#1C1612]">{openStatus.label}</p>
                    <p className="text-xs text-[#6B5D52] mt-0.5">{openStatus.detail}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#1A2E4C] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <a
                      href={`tel:${config.phone.replace(/[^+\d]/g, '')}`}
                      className="font-medium text-[#1C1612] tabular-nums hover:underline underline-offset-4"
                    >
                      {config.phone}
                    </a>
                    <p className="text-xs text-[#6B5D52] mt-0.5">
                      <a
                        href={config.facebookUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline underline-offset-4"
                      >
                        facebook.com/kklockcafe
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#1C1612]/10 flex flex-wrap gap-3">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  'K-Klock Cafe ' + config.address
                )}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#14233B] transition-colors"
              >
                {t(lang, 'Open in Google Maps', 'গুগল ম্যাপে দেখুন')}
              </a>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="px-4 py-2.5 border border-[#1C1612]/20 text-xs font-semibold text-[#1C1612] rounded-lg hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                {t(lang, 'Contact details', 'যোগাযোগ পাতা')}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[300px] rounded-xl overflow-hidden border border-[#1C1612]/10 bg-[#EFE7DA]">
            <iframe
              title="K-Klock Cafe Uttara Sector 6 Location Map"
              src="https://www.openstreetmap.org/export/embed.html?bbox=90.3910%2C23.8695%2C90.4080%2C23.8815&layer=mapnik&marker=23.8759%2C90.3995"
              className="w-full h-full min-h-[300px] border-0"
              loading="lazy"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
