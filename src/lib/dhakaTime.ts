import type { CafeConfig, Language, MealPeriod } from '../types.ts';

export interface DhakaClockState {
  formattedTime: string;
  formattedDate: string;
  hour: number;
  minute: number;
  mealPeriod: Exclude<MealPeriod, 'all_day'>;
  mealLabel: { en: string; bn: string };
}

export function getDhakaClock(): DhakaClockState {
  const now = new Date();
  const dhakaTimeStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  const [hStr, mStr] = dhakaTimeStr.split(':');
  const hour = parseInt(hStr || '12', 10);
  const minute = parseInt(mStr || '0', 10);

  const formattedTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const formattedDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  let mealPeriod: Exclude<MealPeriod, 'all_day'> = 'lunch_afternoon';
  let mealLabel = { en: 'Afternoon Plates', bn: 'দুপুর ও বিকেলের খাবার' };

  if (hour >= 6 && hour < 12) {
    mealPeriod = 'breakfast';
    mealLabel = { en: 'Morning Table', bn: 'সকালের নাশতা' };
  } else if (hour >= 17 || hour < 4) {
    mealPeriod = 'dinner';
    mealLabel = { en: 'Evening & Dinner', bn: 'সন্ধ্যা ও রাতের ডিনার' };
  }

  return {
    formattedTime,
    formattedDate,
    hour,
    minute,
    mealPeriod,
    mealLabel,
  };
}

export function getDhakaOpenStatus(
  config: CafeConfig,
  lang: Language
): { isOpen: boolean | null; label: string; detail: string } {
  if (config.holidayClosed) {
    return {
      isOpen: false,
      label: lang === 'bn' ? 'আজ বন্ধ' : 'Closed today',
      detail: config.holidayMessage || (lang === 'bn' ? 'ছুটির কারণে আজ বন্ধ রয়েছে।' : 'Closed for a holiday.'),
    };
  }

  if (!config.hoursConfirmed) {
    return {
      isOpen: null,
      label: lang === 'bn' ? 'সময়সূচি নিশ্চিত করা হচ্ছে' : 'Hours to be confirmed',
      detail:
        lang === 'bn'
          ? 'দয়া করে কল করে খোলা থাকার সময় নিশ্চিত হন'
          : 'Call 01755-617097 to confirm today’s seating hours',
    };
  }

  const clock = getDhakaClock();
  const [openH, openM] = (config.openingTime || '09:00').split(':').map(Number);
  const [closeH, closeM] = (config.closingTime || '23:00').split(':').map(Number);

  const nowMins = clock.hour * 60 + clock.minute;
  const openMins = (openH || 0) * 60 + (openM || 0);
  const closeMins = (closeH || 0) * 60 + (closeM || 0);

  const isOpen =
    closeMins >= openMins
      ? nowMins >= openMins && nowMins < closeMins
      : nowMins >= openMins || nowMins < closeMins;

  const formatHm = (hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    const d = new Date(Date.UTC(2026, 0, 1, h || 0, m || 0));
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  };

  const hoursRange = `${formatHm(config.openingTime || '09:00')} – ${formatHm(config.closingTime || '23:00')}`;

  return {
    isOpen,
    label: isOpen
      ? lang === 'bn'
        ? 'এখন খোলা'
        : 'Open now'
      : lang === 'bn'
      ? 'এখন বন্ধ'
      : 'Closed now',
    detail: config.hoursNote ? `${hoursRange} · ${config.hoursNote}` : hoursRange,
  };
}

export function formatBDT(amount: number, lang: Language): string {
  if (!amount || amount <= 0) {
    return lang === 'bn' ? 'মূল্য শীঘ্রই আসছে' : 'Price coming soon';
  }
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export function formatDecimalBDT(amount: number): string {
  return `৳${Number(amount || 0).toFixed(2)}`;
}

export function formatItemPrice(
  item: { price: number; priceLabel?: string },
  lang: Language
): string {
  if (item.priceLabel) {
    if (item.priceLabel.toLowerCase().includes('mrp')) {
      return lang === 'bn' ? 'এমআরপি অনুযায়ী' : item.priceLabel;
    }
    return item.priceLabel;
  }
  return formatBDT(item.price, lang);
}

export function computeVatAndTotal(subtotal: number, deliveryFee = 0): {
  vatAmount: number;
  total: number;
} {
  const vatAmount = Math.round(subtotal * 0.05 * 100) / 100;
  const total = Math.round(subtotal + vatAmount + deliveryFee);
  return { vatAmount, total };
}
