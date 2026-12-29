import { useEffect, useMemo, useState } from 'react';
import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';
import { createLocalDemoOrder, isApiUnavailableResponse } from '../lib/demoOrders.ts';
import { computeVatAndTotal, formatBDT, formatDecimalBDT } from '../lib/dhakaTime.ts';
import type { OrderType, PaymentMethod } from '../types.ts';

interface CheckoutPageProps {
  navigate: (to: string) => void;
}

export function CheckoutPage({ navigate }: CheckoutPageProps) {
  const {
    lang,
    config,
    menuItems,
    cart,
    cartSubtotal,
    clearCart,
    prefilledTable,
  } = useCafe();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderType, setOrderType] = useState<OrderType>(() =>
    prefilledTable ? 'dine_in' : 'dine_in'
  );
  const [tableNumber, setTableNumber] = useState(prefilledTable || '');
  const [pickupTime, setPickupTime] = useState('In 30 minutes');
  const [deliveryAreaId, setDeliveryAreaId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [note, setNote] = useState('');

  const availableMethods = useMemo(() => {
    const list: PaymentMethod[] = ['bkash', 'nagad', 'bank'];
    if (config.codEnabled) list.push('pay_at_counter_cod');
    return list;
  }, [config.codEnabled]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    availableMethods[0] || 'pay_at_counter_cod'
  );
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!availableMethods.includes(paymentMethod) && availableMethods.length > 0) {
      setPaymentMethod(availableMethods[0]);
    }
  }, [availableMethods, paymentMethod]);

  useEffect(() => {
    if (prefilledTable && !tableNumber) {
      setTableNumber(prefilledTable);
    }
  }, [prefilledTable, tableNumber]);

  const selectedArea = useMemo(() => {
    if (orderType !== 'delivery') return null;
    return config.deliveryAreas.find((a) => a.id === deliveryAreaId) || null;
  }, [orderType, config.deliveryAreas, deliveryAreaId]);

  const deliveryFee = selectedArea ? selectedArea.fee : 0;
  const { vatAmount, total: totalAmount } = computeVatAndTotal(cartSubtotal, deliveryFee);

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1612]">
          {t(lang, 'Your bag is empty', 'আপনার ব্যাগ খালি')}
        </h1>
        <p className="text-sm text-[#6B5D52]">
          {t(lang, 'Add dishes from the menu before checking out.', 'চেকআউট করার আগে মেনু থেকে খাবার যোগ করুন।')}
        </p>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="px-6 py-3 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg cursor-pointer"
        >
          {t(lang, 'Go to Menu', 'মেনুতে যান')}
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanPhone = customerPhone.replace(/[\s\-()]/g, '');
    if (!/^(\+?88)?01[3-9][0-9]{8}$/.test(cleanPhone)) {
      setErrorMsg(
        t(
          lang,
          'Please enter a valid Bangladeshi mobile number (e.g. 01755617097).',
          'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন ০১৭৫৫৬১৭০৯৭)।'
        )
      );
      return;
    }

    setSubmitting(true);
    const orderPayload = {
      customerName: customerName.trim(),
      customerPhone: cleanPhone,
      orderType,
      tableNumber: orderType === 'dine_in' ? tableNumber.trim() : undefined,
      pickupTime: orderType === 'pickup' ? pickupTime : undefined,
      deliveryAreaId: orderType === 'delivery' ? deliveryAreaId : undefined,
      deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : undefined,
      note: note.trim() || undefined,
      paymentMethod,
      senderNumber:
        paymentMethod === 'bkash' || paymentMethod === 'nagad'
          ? senderNumber.replace(/[\s\-()]/g, '')
          : undefined,
      transactionId:
        paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'bank'
          ? transactionId.trim()
          : undefined,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        quantity: c.quantity,
        selectedOption: c.selectedOption,
      })),
    };

    const runLocalDemoFallback = () => {
      const localResult = createLocalDemoOrder(orderPayload, config, menuItems);
      if (!localResult.ok) {
        setErrorMsg(localResult.error);
        return;
      }
      clearCart();
      navigate(`/order/${localResult.trackingToken}`);
    };

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      if (isApiUnavailableResponse(response)) {
        runLocalDemoFallback();
        return;
      }

      const data = (await response.json()) as {
        error?: string;
        trackingToken?: string;
      };

      if (!response.ok || !data.trackingToken) {
        setErrorMsg(data.error || t(lang, 'Could not place order.', 'অর্ডার সম্পন্ন করা যায়নি।'));
        return;
      }

      clearCart();
      navigate(`/order/${data.trackingToken}`);
    } catch {
      // Static hosting (e.g. Netlify) or offline demo mode: fall back locally
      runLocalDemoFallback();
    } finally {
      setSubmitting(false);
    }
  };

  const renderWalletInstructions = (methodLabel: string) => (
    <div className="mt-3 p-4 rounded-xl bg-[#FAF7F2] border border-[#1C1612]/15 space-y-3 text-sm">
      <div className="pb-3 border-b border-[#1C1612]/10 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#A66B24]">
          {t(lang, 'Demo / Test Mode Only', 'ডেমো / টেস্ট মোড')}
        </p>
        <p className="text-sm font-semibold text-[#1C1612]">
          {methodLabel}: {t(lang, 'No real account number — do not send real money.', 'কোনো আসল অ্যাকাউন্ট নম্বর নেই — আসল টাকা পাঠাবেন না।')}
        </p>
      </div>

      <ol className="list-decimal list-inside space-y-1 text-xs text-[#3D342C] leading-relaxed">
        <li>
          {t(
            lang,
            `This showcase previews the manual ${methodLabel} verification workflow with an order total of`,
            `এই ডেমোতে ম্যানুয়াল ${methodLabel} যাচাইকরণ প্রক্রিয়া দেখানো হচ্ছে। অর্ডারের মোট পরিমাণ:`
          )}{' '}
          <strong className="tabular-nums">{formatBDT(totalAmount, lang)}</strong>.
        </li>
        <li>
          {t(
            lang,
            'Enter any sample Bangladeshi mobile number and a demo reference ID below (for example: DEMO-TRX-001).',
            'নিচে একটি নমুনা মোবাইল নম্বর এবং ডেমো রেফারেন্স আইডি লিখুন (যেমন: DEMO-TRX-001)।'
          )}
        </li>
        <li>
          {t(
            lang,
            'No PIN, OTP, or password is ever requested. Submitted demo orders are marked "Payment checking / demo".',
            'কখনোই পিন, ওটিপি বা পাসওয়ার্ড চাওয়া হয় না। ডেমো অর্ডার "পেমেন্ট যাচাই চলছে (ডেমো)" অবস্থায় থাকবে।'
          )}
        </li>
      </ol>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block text-xs font-medium text-[#1C1612] mb-1">
            {t(lang, 'Demo Sender Mobile Number', 'ডেমো প্রেরকের মোবাইল নম্বর')}
          </label>
          <input
            type="tel"
            required
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm tabular-nums min-h-[44px]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#1C1612] mb-1">
            {t(lang, 'Demo Transaction ID (TrxID)', 'ডেমো ট্রানজেকশন আইডি (TrxID)')}
          </label>
          <input
            type="text"
            required
            minLength={4}
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            placeholder="e.g. DEMO-TRX-001"
            className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm uppercase min-h-[44px]"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="pb-6 mb-6 border-b border-[#1C1612]/10">
        <p className="text-xs font-semibold tracking-wider uppercase text-[#A66B24]">
          {t(lang, 'Direct Ordering · Demo Showcase', 'সরাসরি অর্ডার · ডেমো প্রদর্শনী')}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1612] mt-1">
          {t(lang, 'Checkout', 'চেকআউট')}
        </h1>
      </div>

      {/* Prominent Demo Checkout Banner */}
      <div
        role="alert"
        className="mb-8 p-4 rounded-xl bg-[#A66B24]/15 border border-[#A66B24]/40 text-[#1C1612] space-y-1"
      >
        <p className="text-sm font-bold">
          {t(
            lang,
            'Demo checkout — do not send real money',
            'ডেমো চেকআউট — আসল টাকা পাঠাবেন না'
          )}
        </p>
        <p className="text-xs text-[#3D342C] leading-relaxed">
          {t(
            lang,
            'This is a portfolio showcase running in test mode only. Live payment gateways are disabled, no real payment numbers are shown, and we never ask for your PIN, OTP, or password.',
            'এটি একটি পোর্টফোলিও ডেমো। লাইভ পেমেন্ট গেটওয়ে বন্ধ আছে, কোনো আসল পেমেন্ট নম্বর দেখানো হয়নি এবং কখনোই আপনার পিন, ওটিপি বা পাসওয়ার্ড চাওয়া হবে না।'
          )}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Customer & Payment Details */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Order Type */}
          <section className="p-5 sm:p-6 bg-[#F3EDE3]/60 border border-[#1C1612]/10 rounded-xl space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
              {t(lang, '1. How would you like your order?', '১. অর্ডারের ধরন নির্বাচন করুন')}
            </h2>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'dine_in', en: 'Dine-in', bn: 'ডাইন-ইন' },
                  { id: 'pickup', en: 'Pickup', bn: 'পিকআপ' },
                  { id: 'delivery', en: 'Delivery', bn: 'ডেলিভারি' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOrderType(tab.id)}
                  className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer min-h-[44px] ${
                    orderType === tab.id
                      ? 'bg-[#1A2E4C] text-[#FAF7F2] border-[#1A2E4C]'
                      : 'bg-[#FAF7F2] text-[#3D342C] border-[#1C1612]/15 hover:text-[#1C1612]'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>

            {orderType === 'dine_in' && (
              <div>
                <label className="block text-xs font-medium text-[#1C1612] mb-1">
                  {t(lang, 'Table Number', 'টেবিল নম্বর')}
                </label>
                <input
                  type="text"
                  required
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder={t(lang, 'e.g. 5', 'যেমন ৫')}
                  className="w-full max-w-xs px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
                />
              </div>
            )}

            {orderType === 'pickup' && (
              <div>
                <label className="block text-xs font-medium text-[#1C1612] mb-1">
                  {t(lang, 'Preferred Pickup Time', 'পিকআপের সময়')}
                </label>
                <select
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full max-w-xs px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
                >
                  <option value="As soon as ready (20–30 mins)">
                    {t(lang, 'As soon as ready (20–30 mins)', 'প্রস্তুত হওয়ামাত্র (২০–৩০ মিনিট)')}
                  </option>
                  <option value="In 30 minutes">{t(lang, 'In 30 minutes', '৩০ মিনিট পর')}</option>
                  <option value="In 45 minutes">{t(lang, 'In 45 minutes', '৪৫ মিনিট পর')}</option>
                  <option value="In 1 hour">{t(lang, 'In 1 hour', '১ ঘণ্টা পর')}</option>
                </select>
              </div>
            )}

            {orderType === 'delivery' && (
              <div className="space-y-3">
                {config.deliveryAreas.length === 0 ? (
                  <p className="text-sm text-[#991B1B] bg-[#FAF7F2] border border-[#991B1B]/20 rounded-lg p-3">
                    {t(
                      lang,
                      'Delivery areas have not been set by the cafe yet. Please select Dine-in or Pickup, or call 01755-617097.',
                      'ডেলিভারি এলাকা এখনও নির্ধারিত হয়নি। অনুগ্রহ করে ডাইন-ইন বা পিকআপ বেছে নিন অথবা ০১৭৫৫-৬১৭০৯৭ নম্বরে কল করুন।'
                    )}
                  </p>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1612] mb-1">
                        {t(lang, 'Delivery Area (Dhaka)', 'ডেলিভারি এলাকা (ঢাকা)')}
                      </label>
                      <select
                        required
                        value={deliveryAreaId}
                        onChange={(e) => setDeliveryAreaId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
                      >
                        <option value="">{t(lang, 'Select your area...', 'এলাকা নির্বাচন করুন...')}</option>
                        {config.deliveryAreas.map((area) => (
                          <option key={area.id} value={area.id}>
                            {lang === 'bn' && area.nameBn ? area.nameBn : area.name} (
                            {area.fee > 0 ? formatBDT(area.fee, lang) : t(lang, 'Free', 'ফ্রি')})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1612] mb-1">
                        {t(lang, 'Full Delivery Address', 'সম্পূর্ণ ডেলিভারি ঠিকানা')}
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder={t(lang, 'House, road, flat/floor, landmark...', 'বাড়ি, রোড, ফ্ল্যাট নম্বর...')}
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* 2. Contact Details */}
          <section className="p-5 sm:p-6 bg-[#F3EDE3]/60 border border-[#1C1612]/10 rounded-xl space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
              {t(lang, '2. Your Details', '২. আপনার তথ্য')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1C1612] mb-1">
                  {t(lang, 'Full Name', 'আপনার নাম')}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t(lang, 'e.g. Tanvir Ahmed', 'যেমন তানভীর আহমেদ')}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C1612] mb-1">
                  {t(lang, 'Bangladeshi Mobile Number', 'মোবাইল নম্বর')}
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

            <div>
              <label className="block text-xs font-medium text-[#1C1612] mb-1">
                {t(lang, 'Kitchen Note (optional)', 'বিশেষ নির্দেশনা (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t(lang, 'Spice level, allergies, cutlery request...', 'ঝাল কম, অ্যালার্জি বা অন্য কোনো নির্দেশনা...')}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm min-h-[44px]"
              />
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="p-5 sm:p-6 bg-[#F3EDE3]/60 border border-[#1C1612]/10 rounded-xl space-y-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
                {t(lang, '3. Payment Method (Demo)', '৩. পেমেন্ট পদ্ধতি (ডেমো)')}
              </h2>
              <p className="text-xs text-[#6B5D52] mt-1">
                {t(
                  lang,
                  'Test mode only — no real money is collected. Demo online orders are marked "Payment checking / demo".',
                  'শুধুমাত্র টেস্ট মোড — কোনো আসল টাকা নেওয়া হবে না। ডেমো অনলাইন অর্ডার "পেমেন্ট যাচাই চলছে (ডেমো)" অবস্থায় থাকবে।'
                )}
              </p>
            </div>

            <div className="space-y-2.5">
              {availableMethods.map((method) => {
                const label =
                  method === 'bkash'
                    ? t(lang, 'bKash (Demo)', 'বিকাশ (ডেমো)')
                    : method === 'nagad'
                    ? t(lang, 'Nagad (Demo)', 'নগদ (ডেমো)')
                    : method === 'bank'
                    ? t(lang, 'Bank Transfer (Demo)', 'ব্যাংক ট্রান্সফার (ডেমো)')
                    : orderType === 'delivery'
                    ? t(lang, 'Cash on Delivery (Demo)', 'ক্যাশ অন ডেলিভারি (ডেমো)')
                    : t(lang, 'Pay at Counter (Demo)', 'কাউন্টারে পেমেন্ট (ডেমো)');

                return (
                  <div key={method}>
                    <label
                      className={`flex items-center justify-between gap-2 p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[48px] ${
                        paymentMethod === method
                          ? 'bg-[#FAF7F2] border-[#1A2E4C]'
                          : 'bg-[#FAF7F2]/60 border-[#1C1612]/15'
                      }`}
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold text-[#1C1612]">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === method}
                          onChange={() => setPaymentMethod(method)}
                          className="accent-[#1A2E4C]"
                        />
                        <span>{label}</span>
                      </span>
                      {method !== 'pay_at_counter_cod' && (
                        <span className="text-xs text-[#6B5D52] shrink-0">
                          {t(lang, 'Demo verification', 'ডেমো যাচাই')}
                        </span>
                      )}
                    </label>

                    {paymentMethod === 'bkash' &&
                      method === 'bkash' &&
                      renderWalletInstructions('bKash')}

                    {paymentMethod === 'nagad' &&
                      method === 'nagad' &&
                      renderWalletInstructions('Nagad')}

                    {paymentMethod === 'bank' && method === 'bank' && (
                      <div className="mt-3 p-4 rounded-xl bg-[#FAF7F2] border border-[#1C1612]/15 space-y-3 text-sm">
                        <div className="pb-2 border-b border-[#1C1612]/10 space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#A66B24]">
                            {t(lang, 'Demo / Test Mode Only', 'ডেমো / টেস্ট মোড')}
                          </p>
                          <p className="text-xs text-[#3D342C]">
                            {t(
                              lang,
                              'No real bank account number is listed here — do not send real money. Enter any demo reference ID (at least 4 characters) to preview the order status flow.',
                              'এখানে কোনো আসল ব্যাংক অ্যাকাউন্ট নম্বর দেওয়া নেই — আসল টাকা পাঠাবেন না। অর্ডার ট্র্যাকিং দেখতে যেকোনো ডেমো রেফারেন্স নম্বর লিখুন (কমপক্ষে ৪ অক্ষর)।'
                            )}
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#1C1612] mb-1">
                            {t(lang, 'Demo Transfer Reference ID', 'ডেমো ট্রান্সফার রেফারেন্স নম্বর')}
                          </label>
                          <input
                            type="text"
                            required
                            minLength={4}
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            placeholder="e.g. DEMO-BANK-001"
                            className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded-lg text-sm uppercase min-h-[44px]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 p-5 sm:p-6 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl space-y-5 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">
            {t(lang, 'Order Summary', 'অর্ডার সারাংশ')}
          </h2>

          <div className="space-y-3 divide-y divide-[#1C1612]/10">
            {cart.map((item) => (
              <div key={item.key} className="pt-3 first:pt-0 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-[#1C1612]">
                    <span className="tabular-nums">{item.quantity}×</span>{' '}
                    {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                  </p>
                  {item.selectedOption && (
                    <p className="text-xs text-[#6B5D52]">{item.selectedOption}</p>
                  )}
                </div>
                <span className="font-semibold text-[#1C1612] tabular-nums shrink-0">
                  {formatBDT(item.unitPrice * item.quantity, lang)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#1C1612]/15 space-y-2 text-sm">
            <div className="flex justify-between text-[#3D342C]">
              <span>{t(lang, 'Subtotal', 'উপ-মোট')}</span>
              <span className="tabular-nums font-medium">{formatBDT(cartSubtotal, lang)}</span>
            </div>
            <div className="flex justify-between text-[#3D342C]">
              <span>{t(lang, 'VAT (5%)', 'ভ্যাট (৫%)')}</span>
              <span className="tabular-nums font-medium">{formatDecimalBDT(vatAmount)}</span>
            </div>
            {orderType === 'delivery' && (
              <div className="flex justify-between text-[#3D342C]">
                <span>{t(lang, 'Delivery fee', 'ডেলিভারি চার্জ')}</span>
                <span className="tabular-nums font-medium">
                  {selectedArea ? formatBDT(deliveryFee, lang) : '—'}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#1C1612] pt-2 border-t border-[#1C1612]/10">
              <span>{t(lang, 'Total (rounded)', 'সর্বমোট (রাউন্ডেড)')}</span>
              <span className="tabular-nums">{formatBDT(totalAmount, lang)}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#991B1B]/10 border border-[#991B1B]/25 text-xs text-[#991B1B] font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (orderType === 'delivery' && config.deliveryAreas.length === 0)}
            className="w-full py-3.5 px-5 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] disabled:opacity-50 transition-colors cursor-pointer min-h-[46px]"
          >
            {submitting
              ? t(lang, 'Submitting order...', 'অর্ডার জমা হচ্ছে...')
              : t(lang, 'Place Order', 'অর্ডার নিশ্চিত করুন')}
          </button>
        </aside>
      </form>
    </div>
  );
}
