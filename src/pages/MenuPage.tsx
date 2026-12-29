import { Clock, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DishImage } from '../components/DishImage.tsx';
import { useCafe } from '../context/CafeContext.tsx';
import { MENU_CATEGORIES } from '../data/initialMenu.ts';
import { CATEGORY_LABELS, t } from '../data/translations.ts';
import { formatBDT, formatItemPrice, getDhakaClock } from '../lib/dhakaTime.ts';
import type { MenuCategory, MenuItem } from '../types.ts';

export function MenuPage() {
  const {
    lang,
    menuItems,
    addToCart,
    setCartOpen,
    prefilledTable,
    setPrefilledTable,
    config,
  } = useCafe();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | 'All'>('All');
  const [onlyNowPeriod, setOnlyNowPeriod] = useState(false);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [modalQty, setModalQty] = useState(1);

  const dhakaClock = getDhakaClock();

  const availableCategories = useMemo(() => {
    const present = new Set(menuItems.map((m) => m.category));
    return MENU_CATEGORIES.filter((cat) => present.has(cat));
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (onlyNowPeriod && item.mealPeriod !== 'all_day' && item.mealPeriod !== dhakaClock.mealPeriod) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.nameBn || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [menuItems, selectedCategory, onlyNowPeriod, dhakaClock.mealPeriod, search]);

  const openModal = (item: MenuItem) => {
    setActiveItem(item);
    setSelectedOption(item.options && item.options.length > 0 ? item.options[0].name : '');
    setModalQty(1);
  };

  const handleModalAdd = () => {
    if (!activeItem) return;
    if (activeItem.soldOut || !activeItem.price || activeItem.price <= 0) return;
    addToCart(activeItem, modalQty, selectedOption || undefined);
    setActiveItem(null);
    setCartOpen(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-7">
      {/* Page Title & QR Table Notice */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1C1612]/10">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
            {t(lang, 'K-Klock Kitchen', 'কে-ক্লক কিচেন')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] mt-1">
            {t(lang, 'Our Menu', 'আমাদের মেনু')}
          </h1>
          <p className="text-sm text-[#3D342C] mt-1.5 max-w-xl">
            {t(
              lang,
              'All prices in BDT. 5% VAT is added at checkout (total rounded to the nearest taka). Water is served in-cafe as per MRP.',
              'সকল মূল্য টাকায় (BDT)। চেকআউটে ৫% ভ্যাট যুক্ত হবে (সর্বমোট নিকটতম টাকায় রাউন্ডেড)। পানি শুধুমাত্র ক্যাফেতে এমআরপি অনুযায়ী।'
            )}
          </p>
        </div>

        {prefilledTable && (
          <div className="bg-[#F3EDE3] border border-[#1C1612]/15 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <div className="text-sm">
              <p className="font-semibold text-[#1C1612]">
                {t(lang, `Ordering for Table ${prefilledTable}`, `টেবিল ${prefilledTable}-এর জন্য অর্ডার`)}
              </p>
              <p className="text-xs text-[#6B5D52]">
                {t(lang, 'Filled from your table QR link', 'টেবিল কিউআর লিংক থেকে যুক্ত হয়েছে')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrefilledTable('')}
              className="text-xs text-[#6B5D52] hover:text-[#1C1612] underline underline-offset-4 cursor-pointer"
            >
              {t(lang, 'Clear', 'মুছুন')}
            </button>
          </div>
        )}
      </div>

      {config.holidayClosed && (
        <div className="bg-[#F3EDE3] border border-[#991B1B]/30 rounded-xl p-4 text-sm text-[#1C1612]">
          <p className="font-semibold">{t(lang, 'Closed today', 'আজ বন্ধ রয়েছে')}</p>
          <p className="text-[#3D342C] mt-0.5">{config.holidayMessage}</p>
        </div>
      )}

      {/* Search + Dhaka Time-of-Day Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#6B5D52] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'Search pasta, chicken, seafood, rice bowl...', 'খাবার খুঁজুন (পাস্তা, চিকেন, রাইস বোল)...')}
            aria-label={t(lang, 'Search menu items', 'মেনু খুঁজুন')}
            className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm text-[#1C1612] placeholder:text-[#6B5D52] focus:outline-none focus:border-[#1A2E4C] min-h-[44px]"
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyNowPeriod((v) => !v)}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0 ${
            onlyNowPeriod
              ? 'bg-[#1A2E4C] text-[#FAF7F2] border-[#1A2E4C]'
              : 'bg-[#F3EDE3] text-[#1C1612] border-[#1C1612]/15 hover:bg-[#EAE1D2]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {dhakaClock.formattedTime} · {lang === 'bn' ? dhakaClock.mealLabel.bn : dhakaClock.mealLabel.en}
          </span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 max-w-full">
        <button
          type="button"
          onClick={() => setSelectedCategory('All')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] ${
            selectedCategory === 'All'
              ? 'bg-[#1A2E4C] text-[#FAF7F2]'
              : 'bg-[#F3EDE3] text-[#3D342C] hover:text-[#1C1612]'
          }`}
        >
          {t(lang, 'All Dishes', 'সব খাবার')}
        </button>
        {availableCategories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] ${
              selectedCategory === cat
                ? 'bg-[#1A2E4C] text-[#FAF7F2]'
                : 'bg-[#F3EDE3] text-[#3D342C] hover:text-[#1C1612]'
            }`}
          >
            {CATEGORY_LABELS[cat]?.[lang] || cat}
          </button>
        ))}
      </div>

      {/* Menu Grid */}
      {filteredItems.length === 0 ? (
        <div className="py-16 text-center border border-[#1C1612]/10 rounded-xl bg-[#F3EDE3]/40 px-4">
          <p className="font-serif text-2xl font-semibold text-[#1C1612]">
            {t(lang, 'No matching dishes found', 'কোনো খাবার পাওয়া যায়নি')}
          </p>
          <p className="text-sm text-[#6B5D52] mt-1">
            {t(lang, 'Try clearing your search or switching back to All Dishes.', 'সার্চ মুছে সব খাবার দেখুন।')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('All');
              setOnlyNowPeriod(false);
            }}
            className="mt-4 px-4 py-2 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg cursor-pointer"
          >
            {t(lang, 'Reset filters', 'ফিল্টার রিসেট করুন')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const catLabel = CATEGORY_LABELS[item.category]?.[lang] || item.category;
            const isOrderableItem = item.orderable !== false && item.price > 0;
            const canOrderOnline =
              isOrderableItem && !item.soldOut && config.onlineOrderingEnabled && !config.holidayClosed;

            return (
              <article
                key={item.id}
                className="flex flex-col border border-[#1C1612]/10 rounded-xl overflow-hidden bg-[#FAF7F2] hover:border-[#1C1612]/25 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openModal(item)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#EFE7DA] text-left cursor-pointer"
                >
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    itemName={item.name}
                    className="w-full h-full hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B5D52]">
                      <span>{catLabel}</span>
                      {item.soldOut ? (
                        <span className="font-semibold text-[#991B1B]">
                          {t(lang, 'Sold out', 'শেষ হয়ে গেছে')}
                        </span>
                      ) : item.orderable === false ? (
                        <span className="font-medium text-[#6B5D52]">
                          {t(lang, 'In-cafe only', 'শুধু ক্যাফেতে')}
                        </span>
                      ) : item.popular ? (
                        <span className="font-medium text-[#A66B24]">
                          {t(lang, 'Popular', 'জনপ্রিয়')}
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => openModal(item)}
                      className="text-left block w-full mt-1 cursor-pointer"
                    >
                      <h2 className="font-serif text-xl font-semibold text-[#1C1612] hover:text-[#1A2E4C] transition-colors">
                        {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                      </h2>
                    </button>

                    {item.description && (
                      <p className="text-sm text-[#3D342C] mt-1.5 line-clamp-2 leading-relaxed">
                        {lang === 'bn' && item.descriptionBn ? item.descriptionBn : item.description}
                      </p>
                    )}

                    {item.options && item.options.length > 0 && (
                      <p className="text-xs text-[#6B5D52] mt-2">
                        {t(lang, 'Options:', 'পছন্দ:')}{' '}
                        {item.options.map((o) => o.name).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#1C1612]/10 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#1C1612] tabular-nums">
                      {formatItemPrice(item, lang)}
                    </span>

                    {canOrderOnline ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (item.options && item.options.length > 0) {
                            openModal(item);
                          } else {
                            addToCart(item, 1);
                          }
                        }}
                        className="px-4 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
                      >
                        {item.options && item.options.length > 0
                          ? t(lang, 'Choose option', 'পছন্দ বেছে নিন')
                          : t(lang, 'Add to cart', 'কার্টে যোগ করুন')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        className="px-4 py-2.5 border border-[#1C1612]/15 text-[#6B5D52] text-xs font-medium rounded-lg hover:bg-[#F3EDE3] transition-colors cursor-pointer min-h-[44px]"
                      >
                        {item.soldOut
                          ? t(lang, 'Unavailable', 'উপলব্ধ নয়')
                          : item.orderable === false
                          ? t(lang, 'In-cafe only', 'শুধু ক্যাফেতে')
                          : t(lang, 'Details', 'বিস্তারিত')}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dish Detail Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.name}
        >
          <div
            className="fixed inset-0 bg-[#1C1612]/50"
            onClick={() => setActiveItem(null)}
          />
          <div className="relative z-10 w-full max-w-lg bg-[#FAF7F2] sm:rounded-xl rounded-t-2xl overflow-hidden border border-[#1C1612]/15 shadow-2xl max-h-[92vh] flex flex-col">
            <div className="relative aspect-[4/3] w-full bg-[#EFE7DA] shrink-0">
              <DishImage
                src={activeItem.imageUrl}
                alt={activeItem.name}
                itemName={activeItem.name}
                className="w-full h-full"
              />
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-[#FAF7F2]/90 text-[#1C1612] flex items-center justify-center border border-[#1C1612]/15 hover:bg-[#FAF7F2]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              <div>
                <p className="text-xs text-[#6B5D52]">
                  {CATEGORY_LABELS[activeItem.category]?.[lang] || activeItem.category}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#1C1612] mt-0.5">
                  {lang === 'bn' && activeItem.nameBn ? activeItem.nameBn : activeItem.name}
                </h2>
                <p className="text-base font-semibold text-[#1C1612] tabular-nums mt-1">
                  {formatItemPrice(activeItem, lang)}
                </p>
              </div>

              {activeItem.description && (
                <p className="text-sm text-[#3D342C] leading-relaxed">
                  {lang === 'bn' && activeItem.descriptionBn
                    ? activeItem.descriptionBn
                    : activeItem.description}
                </p>
              )}

              {activeItem.options && activeItem.options.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-[#1C1612]">
                    {t(lang, 'Choose an option', 'পছন্দ নির্বাচন করুন')}
                  </p>
                  <div className="space-y-2">
                    {activeItem.options.map((opt) => (
                      <label
                        key={opt.name}
                        className={`flex items-center justify-between p-3 rounded-lg border text-sm cursor-pointer min-h-[44px] ${
                          selectedOption === opt.name
                            ? 'border-[#1A2E4C] bg-[#F3EDE3]'
                            : 'border-[#1C1612]/15'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="dish-option"
                            checked={selectedOption === opt.name}
                            onChange={() => setSelectedOption(opt.name)}
                            className="accent-[#1A2E4C]"
                          />
                          <span>{opt.name}</span>
                        </span>
                        {opt.priceDelta > 0 && (
                          <span className="text-xs font-semibold tabular-nums">
                            +{formatBDT(opt.priceDelta, lang)}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeItem.soldOut ? (
                <div className="p-3 rounded-lg bg-[#F3EDE3] text-sm text-[#991B1B] font-medium">
                  {t(lang, 'This dish is currently sold out.', 'এই খাবারটি বর্তমানে শেষ হয়ে গেছে।')}
                </div>
              ) : activeItem.orderable === false ? (
                <div className="p-3 rounded-lg bg-[#F3EDE3] text-sm text-[#3D342C]">
                  {t(
                    lang,
                    'Served in-cafe only at MRP. Not available for online ordering.',
                    'শুধুমাত্র ক্যাফেতে এমআরপি মূল্যে পাওয়া যায়। অনলাইনে অর্ডার করা যায় না।'
                  )}
                </div>
              ) : activeItem.price <= 0 ? (
                <div className="p-3 rounded-lg bg-[#F3EDE3] text-sm text-[#3D342C]">
                  {t(
                    lang,
                    'Price coming soon. Please call 01755-617097 or ask at the counter to check availability.',
                    'মূল্য শীঘ্রই যুক্ত হবে। বিস্তারিত জানতে ০১৭৫৫-৬১৭০৯৭ নম্বরে কল করুন।'
                  )}
                </div>
              ) : !config.onlineOrderingEnabled || config.holidayClosed ? (
                <div className="p-3 rounded-lg bg-[#F3EDE3] text-sm text-[#3D342C]">
                  {t(lang, 'Online ordering is currently paused.', 'অনলাইন অর্ডার সাময়িকভাবে বন্ধ আছে।')}
                </div>
              ) : (
                <div className="pt-2 flex items-center gap-3">
                  <div className="inline-flex items-center border border-[#1C1612]/20 rounded-lg bg-[#F3EDE3]">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      className="w-11 h-11 font-semibold text-[#1C1612] cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {modalQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.min(50, q + 1))}
                      className="w-11 h-11 font-semibold text-[#1C1612] cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleModalAdd}
                    className="flex-1 py-3 px-4 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] transition-colors cursor-pointer min-h-[44px]"
                  >
                    {t(lang, 'Add to cart', 'কার্টে যোগ করুন')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
