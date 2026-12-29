import type { Language, MenuCategory } from '../types.ts';

export const CATEGORY_LABELS: Record<MenuCategory, { en: string; bn: string }> = {
  Soups: { en: 'Soup', bn: 'স্যুপ' },
  'Appetizers & Snacks': { en: 'Starters & Snacks', bn: 'স্টার্টার ও স্ন্যাকস' },
  Salads: { en: 'Salads', bn: 'সালাদ' },
  Breakfast: { en: 'Breakfast', bn: 'সকালের নাশতা' },
  Pasta: { en: 'Pasta', bn: 'পাস্তা' },
  'Rice Bowls': { en: 'Rice Bowl', bn: 'রাইস বোল' },
  'Chicken & Mains': { en: 'Chicken & Mains', bn: 'চিকেন ও মেইন ডিশ' },
  Seafood: { en: 'Fish & Seafood', bn: 'ফিশ ও সিফুড' },
  Desserts: { en: 'Desserts', bn: 'ডেজার্ট' },
  Coffee: { en: 'Coffee', bn: 'কফি' },
  Mocktails: { en: 'Mocktails & Water', bn: 'মকটেইল ও পানি' },
  'Coffee & Beverages': { en: 'Coffee & Beverages', bn: 'কফি ও পানীয়' },
};

export const ORDER_STATUS_LABELS: Record<string, { en: string; bn: string }> = {
  placed: { en: 'Placed', bn: 'অর্ডার গৃহীত' },
  payment_checking: { en: 'Payment checking / demo', bn: 'পেমেন্ট যাচাই চলছে (ডেমো)' },
  confirmed: { en: 'Confirmed', bn: 'নিশ্চিত হয়েছে' },
  preparing: { en: 'Preparing', bn: 'প্রস্তুত হচ্ছে' },
  ready: { en: 'Ready', bn: 'প্রস্তুত' },
  completed: { en: 'Completed', bn: 'সম্পন্ন' },
  cancelled: { en: 'Cancelled', bn: 'বাতিল' },
};

export const PAYMENT_STATUS_LABELS: Record<string, { en: string; bn: string }> = {
  unpaid: { en: 'Pay at counter / COD (demo)', bn: 'কাউন্টার / ক্যাশ অন ডেলিভারি (ডেমো)' },
  payment_checking: { en: 'Payment checking / demo', bn: 'পেমেন্ট যাচাই চলছে (ডেমো)' },
  verified: { en: 'Payment verified', bn: 'পেমেন্ট নিশ্চিত' },
  rejected: { en: 'Payment rejected', bn: 'পেমেন্ট গৃহীত হয়নি' },
  cash_received: { en: 'Cash received', bn: 'ক্যাশ গৃহীত' },
};

export function t(lang: Language, en: string, bn: string): string {
  return lang === 'bn' ? bn : en;
}
