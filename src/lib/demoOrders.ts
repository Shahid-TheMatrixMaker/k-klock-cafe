import { INITIAL_MENU_ITEMS } from '../data/initialMenu.ts';
import { computeVatAndTotal } from './dhakaTime.ts';
import type {
  CafeConfig,
  MenuItem,
  OrderLineItem,
  OrderTrackingRecord,
  OrderType,
  PaymentMethod,
} from '../types.ts';

const DEMO_ORDERS_KEY = 'kklock_demo_orders_v1';
const DEMO_USED_TRX_KEY = 'kklock_demo_used_trx_v1';
const DEMO_RESERVATIONS_KEY = 'kklock_demo_reservations_v1';

const BD_PHONE_REGEX = /^(\+?88)?01[3-9][0-9]{8}$/;

export interface LocalDemoOrderRecord extends OrderTrackingRecord {
  isLocalDemo: true;
  paymentNotice: string;
}

export interface CreateDemoOrderInput {
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  tableNumber?: string;
  pickupTime?: string;
  deliveryAreaId?: string;
  deliveryAddress?: string;
  note?: string;
  paymentMethod: PaymentMethod;
  senderNumber?: string;
  transactionId?: string;
  items: Array<{
    menuItemId: string;
    quantity: number;
    selectedOption?: string;
  }>;
}

export interface CreateDemoOrderResult {
  ok: true;
  order: LocalDemoOrderRecord;
  trackingToken: string;
}

export interface CreateDemoErrorResult {
  ok: false;
  error: string;
}

function readJsonMap<T>(storageKey: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, T>)
      : {};
  } catch {
    return {};
  }
}

function writeJsonValue(storageKey: string, value: unknown): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // ignore storage quota or privacy-mode errors
  }
}

function generateHexToken(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateOrderCode(): string {
  const rand = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(rand);
    return `KK-${1000 + (rand[0] % 9000)}`;
  }
  return `KK-${1000 + Math.floor(Math.random() * 9000)}`;
}

function normalizePhone(raw: string | undefined): string {
  return (raw || '').replace(/[\s\-()]/g, '').trim();
}

export function isApiUnavailableResponse(res: Response): boolean {
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    return true;
  }
  const contentType = res.headers.get('content-type') || '';
  return !contentType.toLowerCase().includes('application/json');
}

export function createLocalDemoOrder(
  input: CreateDemoOrderInput,
  config: CafeConfig,
  activeMenuItems: MenuItem[] = INITIAL_MENU_ITEMS
): CreateDemoOrderResult | CreateDemoErrorResult {
  const customerName = input.customerName.trim().slice(0, 80);
  const customerPhone = normalizePhone(input.customerPhone);
  const tableNumber = (input.tableNumber || '').trim().slice(0, 20);
  const pickupTime = (input.pickupTime || '').trim().slice(0, 40);
  const deliveryAreaId = (input.deliveryAreaId || '').trim().slice(0, 64);
  const deliveryAddress = (input.deliveryAddress || '').trim().slice(0, 300);
  const senderNumber = normalizePhone(input.senderNumber);
  const transactionId = (input.transactionId || '').trim().slice(0, 80);

  if (customerName.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!BD_PHONE_REGEX.test(customerPhone)) {
    return { ok: false, error: 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX).' };
  }
  if (!['dine_in', 'pickup', 'delivery'].includes(input.orderType)) {
    return { ok: false, error: 'Please select Dine-in, Pickup, or Delivery.' };
  }
  if (input.orderType === 'dine_in' && tableNumber.length < 1) {
    return { ok: false, error: 'Please enter your table number for dine-in orders.' };
  }
  if (input.orderType === 'pickup' && pickupTime.length < 2) {
    return { ok: false, error: 'Please choose a pickup time.' };
  }
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 40) {
    return { ok: false, error: 'Your order must include between 1 and 40 items.' };
  }
  if (!['bkash', 'nagad', 'bank', 'pay_at_counter_cod'].includes(input.paymentMethod)) {
    return { ok: false, error: 'Please choose a valid payment method.' };
  }
  if (input.paymentMethod === 'pay_at_counter_cod' && !config.codEnabled) {
    return { ok: false, error: 'Pay at counter / Cash on Delivery is currently unavailable.' };
  }
  if (input.paymentMethod === 'bkash' || input.paymentMethod === 'nagad') {
    if (!BD_PHONE_REGEX.test(senderNumber)) {
      return {
        ok: false,
        error: 'Please enter a valid demo Bangladeshi sender mobile number (e.g. 017XXXXXXXX).',
      };
    }
    if (transactionId.length < 4) {
      return {
        ok: false,
        error: 'Please enter a demo Transaction ID (at least 4 characters, e.g. DEMO-TRX-001).',
      };
    }
  }
  if (input.paymentMethod === 'bank' && transactionId.length < 4) {
    return {
      ok: false,
      error: 'Please enter a demo bank transfer reference (at least 4 characters, e.g. DEMO-BANK-01).',
    };
  }

  // Build authoritative menu lookup from local menu data (fallback to bundled menu)
  const menuMap = new Map<string, MenuItem>();
  for (const item of INITIAL_MENU_ITEMS) {
    menuMap.set(item.id, item);
  }
  for (const item of activeMenuItems) {
    if (item && item.id) menuMap.set(item.id, item);
  }

  let subtotal = 0;
  const computedItems: OrderLineItem[] = [];

  for (const rawItem of input.items) {
    const qty = Number.isInteger(Number(rawItem.quantity)) ? Number(rawItem.quantity) : 0;
    if (!rawItem.menuItemId || qty < 1 || qty > 50) {
      return { ok: false, error: 'Each item quantity must be between 1 and 50.' };
    }
    const menuItem = menuMap.get(rawItem.menuItemId);
    if (!menuItem) {
      return { ok: false, error: `Menu item not found: ${rawItem.menuItemId}` };
    }
    if (menuItem.soldOut) {
      return { ok: false, error: `${menuItem.name} is currently sold out.` };
    }
    if (menuItem.orderable === false) {
      return {
        ok: false,
        error: `${menuItem.name} is served in-cafe only and cannot be ordered online.`,
      };
    }
    if (!menuItem.price || menuItem.price <= 0) {
      return {
        ok: false,
        error: `${menuItem.name} is not available for online ordering yet (price coming soon).`,
      };
    }

    let optionDelta = 0;
    let matchedOption: string | undefined;
    if (rawItem.selectedOption && Array.isArray(menuItem.options) && menuItem.options.length > 0) {
      const foundOpt = menuItem.options.find((o) => o.name === rawItem.selectedOption);
      if (!foundOpt) {
        return {
          ok: false,
          error: `Invalid option "${rawItem.selectedOption}" for ${menuItem.name}.`,
        };
      }
      optionDelta = Number(foundOpt.priceDelta) || 0;
      matchedOption = foundOpt.name;
    }

    const unitPrice = Math.max(1, Math.round(menuItem.price + optionDelta));
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;

    computedItems.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      unitPrice,
      quantity: qty,
      ...(matchedOption ? { selectedOption: matchedOption } : {}),
      lineTotal,
    });
  }

  let deliveryFee = 0;
  let deliveryAreaName = '';
  if (input.orderType === 'delivery') {
    if (!config.deliveryAreas || config.deliveryAreas.length === 0) {
      return {
        ok: false,
        error: 'Delivery areas are not configured yet. Please choose Dine-in or Pickup.',
      };
    }
    const matchedArea = config.deliveryAreas.find((a) => a.id === deliveryAreaId);
    if (!matchedArea) {
      return { ok: false, error: 'Please select a valid Dhaka delivery area.' };
    }
    if (deliveryAddress.length < 6) {
      return { ok: false, error: 'Please enter your complete delivery address.' };
    }
    deliveryFee = Math.max(0, Math.round(Number(matchedArea.fee) || 0));
    deliveryAreaName = matchedArea.name;
  }

  const { vatAmount, total } = computeVatAndTotal(subtotal, deliveryFee);

  // Reject duplicate demo transaction IDs locally
  let txKey: string | null = null;
  if (input.paymentMethod !== 'pay_at_counter_cod') {
    const normalizedTx = transactionId.toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
    if (normalizedTx.length < 3) {
      return { ok: false, error: 'Transaction ID format is invalid.' };
    }
    txKey = `${input.paymentMethod}_${normalizedTx}`.slice(0, 120);
    const usedMap = readJsonMap<string>(DEMO_USED_TRX_KEY);
    if (usedMap[txKey]) {
      return {
        ok: false,
        error: 'This demo Transaction ID was already submitted in this browser. Try a different sample ID.',
      };
    }
    usedMap[txKey] = new Date().toISOString();
    writeJsonValue(DEMO_USED_TRX_KEY, usedMap);
  }

  const orderId = `demo_${generateHexToken(6)}`;
  const trackingToken = generateHexToken(16);
  const orderCode = generateOrderCode();
  const isManualOnline = input.paymentMethod !== 'pay_at_counter_cod';
  const nowIso = new Date().toISOString();

  // Save zero-PII tracking snapshot locally (never store phone/name/address in tracking record)
  const record: LocalDemoOrderRecord = {
    orderId,
    orderCode,
    orderType: input.orderType,
    ...(input.orderType === 'dine_in' ? { tableNumber } : {}),
    ...(input.orderType === 'pickup' ? { pickupTime } : {}),
    ...(input.orderType === 'delivery' ? { deliveryAreaName } : {}),
    items: computedItems,
    subtotal,
    vatAmount,
    deliveryFee,
    total,
    paymentMethod: input.paymentMethod,
    paymentStatus: isManualOnline ? 'payment_checking' : 'unpaid',
    orderStatus: isManualOnline ? 'payment_checking' : 'placed',
    createdAt: nowIso,
    updatedAt: nowIso,
    isLocalDemo: true,
    paymentNotice: isManualOnline
      ? 'Payment checking / demo — saved locally in this browser. Do not send real money.'
      : 'Demo order placed locally in this browser — no real payment was processed.',
  };

  const ordersMap = readJsonMap<LocalDemoOrderRecord>(DEMO_ORDERS_KEY);
  ordersMap[trackingToken] = record;
  writeJsonValue(DEMO_ORDERS_KEY, ordersMap);

  return { ok: true, order: record, trackingToken };
}

export function getLocalDemoOrder(trackingToken: string): LocalDemoOrderRecord | null {
  if (!/^[a-f0-9]{32}$/.test(trackingToken)) return null;
  const ordersMap = readJsonMap<LocalDemoOrderRecord>(DEMO_ORDERS_KEY);
  return ordersMap[trackingToken] || null;
}

export function createLocalDemoReservation(input: {
  customerName: string;
  customerPhone: string;
  partySize: number;
  date: string;
  time: string;
  note?: string;
}): { ok: true; reservationId: string } | { ok: false; error: string } {
  const customerName = input.customerName.trim().slice(0, 80);
  const customerPhone = normalizePhone(input.customerPhone);
  if (customerName.length < 2) {
    return { ok: false, error: 'Please enter your name.' };
  }
  if (!BD_PHONE_REGEX.test(customerPhone)) {
    return { ok: false, error: 'Please enter a valid Bangladeshi mobile number.' };
  }
  const partySize = Number.isInteger(input.partySize) ? input.partySize : 0;
  if (partySize < 1 || partySize > 30) {
    return { ok: false, error: 'Party size must be between 1 and 30 guests.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { ok: false, error: 'Please select a valid reservation date.' };
  }
  if (input.time.trim().length < 3) {
    return { ok: false, error: 'Please select a reservation time.' };
  }

  const reservationId = `demo_res_${generateHexToken(6)}`;
  const existing = readJsonMap<Record<string, unknown>>(DEMO_RESERVATIONS_KEY);
  existing[reservationId] = {
    reservationId,
    partySize,
    date: input.date,
    time: input.time.trim(),
    status: 'pending',
    isLocalDemo: true,
    createdAt: new Date().toISOString(),
  };
  writeJsonValue(DEMO_RESERVATIONS_KEY, existing);

  return { ok: true, reservationId };
}
