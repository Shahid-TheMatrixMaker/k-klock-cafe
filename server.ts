import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CAFE_CONFIG, INITIAL_MENU_ITEMS } from './src/data/initialMenu.ts';
import { getPaymentGatewayCapabilities } from './src/server/paymentProviders.ts';
import type { CafeConfig, MenuItem, OrderLineItem, OrderType, PaymentMethod } from './src/types.ts';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields: Record<string, FirestoreValue> } };

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(fromFirestoreValue);
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

async function fetchPublicCafeConfig(): Promise<CafeConfig> {
  try {
    const res = await fetch(`${FIRESTORE_BASE}/cafeConfig/public?key=${encodeURIComponent(firebaseConfig.apiKey)}`);
    if (!res.ok) return DEFAULT_CAFE_CONFIG;
    const doc = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    if (!doc.fields) return DEFAULT_CAFE_CONFIG;
    const parsed = fromFirestoreValue({ mapValue: { fields: doc.fields } }) as Partial<CafeConfig>;
    return {
      ...DEFAULT_CAFE_CONFIG,
      ...parsed,
      bkash: { ...DEFAULT_CAFE_CONFIG.bkash, ...(parsed.bkash || {}) },
      nagad: { ...DEFAULT_CAFE_CONFIG.nagad, ...(parsed.nagad || {}) },
      bank: { ...DEFAULT_CAFE_CONFIG.bank, ...(parsed.bank || {}) },
      deliveryAreas: Array.isArray(parsed.deliveryAreas) ? parsed.deliveryAreas : [],
    };
  } catch {
    return DEFAULT_CAFE_CONFIG;
  }
}

async function fetchPublicMenuMap(): Promise<Map<string, MenuItem>> {
  const map = new Map<string, MenuItem>();
  for (const item of INITIAL_MENU_ITEMS) {
    map.set(item.id, item);
  }
  try {
    const res = await fetch(`${FIRESTORE_BASE}/menuItems?pageSize=200&key=${encodeURIComponent(firebaseConfig.apiKey)}`);
    if (!res.ok) return map;
    const data = (await res.json()) as {
      documents?: Array<{ name: string; fields?: Record<string, FirestoreValue> }>;
    };
    if (Array.isArray(data.documents) && data.documents.length > 0) {
      map.clear();
      for (const doc of data.documents) {
        if (!doc.fields) continue;
        const id = doc.name.split('/').pop() || '';
        const parsed = fromFirestoreValue({ mapValue: { fields: doc.fields } }) as Omit<MenuItem, 'id'>;
        if (id && parsed.name) {
          map.set(id, { ...parsed, id });
        }
      }
    }
  } catch {
    // Fallback to INITIAL_MENU_ITEMS map
  }
  return map;
}

async function checkTransactionIdExists(txKey: string): Promise<boolean> {
  const res = await fetch(`${FIRESTORE_BASE}/usedTransactionIds/${encodeURIComponent(txKey)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`);
  if (res.status === 404) return false;
  if (res.ok) return true;
  return false;
}

// Simple in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function normalizeBDPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  return cleaned;
}

const BD_PHONE_REGEX = /^(\+?88)?01[3-9][0-9]{8}$/;

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'k-klock-cafe' });
  });

  app.get('/api/payments/v2/status', (_req, res) => {
    res.json(getPaymentGatewayCapabilities());
  });

  app.post('/api/orders', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`orders:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many order attempts. Please wait a few minutes before trying again.' });
      return;
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const customerName = sanitizeText(body.customerName, 80);
      const customerPhone = normalizeBDPhone(sanitizeText(body.customerPhone, 20));
      const orderType = sanitizeText(body.orderType, 20) as OrderType;
      const tableNumber = sanitizeText(body.tableNumber, 20);
      const pickupTime = sanitizeText(body.pickupTime, 40);
      const deliveryAreaId = sanitizeText(body.deliveryAreaId, 64);
      const deliveryAddress = sanitizeText(body.deliveryAddress, 300);
      const note = sanitizeText(body.note, 300);
      const paymentMethod = sanitizeText(body.paymentMethod, 30) as PaymentMethod;
      const senderNumber = normalizeBDPhone(sanitizeText(body.senderNumber, 30));
      const transactionId = sanitizeText(body.transactionId, 80);
      const requestedItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
        return;
      }
      if (!BD_PHONE_REGEX.test(customerPhone)) {
        res.status(400).json({ error: 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX).' });
        return;
      }
      if (!['dine_in', 'pickup', 'delivery'].includes(orderType)) {
        res.status(400).json({ error: 'Please select Dine-in, Pickup, or Delivery.' });
        return;
      }
      if (orderType === 'dine_in' && tableNumber.length < 1) {
        res.status(400).json({ error: 'Please enter your table number for dine-in orders.' });
        return;
      }
      if (orderType === 'pickup' && pickupTime.length < 2) {
        res.status(400).json({ error: 'Please choose a pickup time.' });
        return;
      }
      if (requestedItems.length < 1 || requestedItems.length > 40) {
        res.status(400).json({ error: 'Your order must include between 1 and 40 items.' });
        return;
      }
      if (!['bkash', 'nagad', 'bank', 'pay_at_counter_cod'].includes(paymentMethod)) {
        res.status(400).json({ error: 'Please choose a valid payment method.' });
        return;
      }

      const [cafeConfig, menuMap] = await Promise.all([
        fetchPublicCafeConfig(),
        fetchPublicMenuMap(),
      ]);

      if (cafeConfig.holidayClosed) {
        res.status(400).json({ error: cafeConfig.holidayMessage || 'K-Klock Cafe is closed today.' });
        return;
      }
      if (!cafeConfig.onlineOrderingEnabled) {
        res.status(400).json({ error: 'Online ordering is temporarily paused. Please call us directly.' });
        return;
      }

      // DEMO / TEST MODE: All four payment options (bKash, Nagad, Bank, Cash)
      // are allowed for portfolio demonstration with no real account numbers or
      // live payment gateway calls. Never request PIN, OTP, or password.
      if (paymentMethod === 'pay_at_counter_cod' && !cafeConfig.codEnabled) {
        res.status(400).json({ error: 'Pay at counter / Cash on Delivery is currently unavailable.' });
        return;
      }

      if (paymentMethod === 'bkash' || paymentMethod === 'nagad') {
        if (!BD_PHONE_REGEX.test(senderNumber)) {
          res.status(400).json({ error: 'Please enter a valid demo Bangladeshi sender mobile number (e.g. 017XXXXXXXX).' });
          return;
        }
        if (transactionId.length < 4) {
          res.status(400).json({ error: 'Please enter a demo Transaction ID (at least 4 characters, e.g. DEMO-TRX-001).' });
          return;
        }
      }
      if (paymentMethod === 'bank' && transactionId.length < 4) {
        res.status(400).json({ error: 'Please enter a demo bank transfer reference (at least 4 characters, e.g. DEMO-BANK-01).' });
        return;
      }

      // Server-side authoritative pricing calculation
      let subtotal = 0;
      const computedItems: OrderLineItem[] = [];

      for (const rawItem of requestedItems) {
        if (!rawItem || typeof rawItem !== 'object') {
          res.status(400).json({ error: 'Invalid item in order.' });
          return;
        }
        const entry = rawItem as Record<string, unknown>;
        const menuItemId = sanitizeText(entry.menuItemId, 128);
        const selectedOption = sanitizeText(entry.selectedOption, 80);
        const qtyRaw = Number(entry.quantity);
        const quantity = Number.isInteger(qtyRaw) ? qtyRaw : 0;

        if (!menuItemId || quantity < 1 || quantity > 50) {
          res.status(400).json({ error: 'Each item quantity must be between 1 and 50.' });
          return;
        }

        const menuItem = menuMap.get(menuItemId);
        if (!menuItem) {
          res.status(400).json({ error: `Menu item not found: ${menuItemId}` });
          return;
        }
        if (menuItem.soldOut) {
          res.status(400).json({ error: `${menuItem.name} is currently sold out.` });
          return;
        }
        if (menuItem.orderable === false) {
          res.status(400).json({ error: `${menuItem.name} is served in-cafe only and cannot be ordered online.` });
          return;
        }
        if (!menuItem.price || menuItem.price <= 0) {
          res.status(400).json({ error: `${menuItem.name} is not available for online ordering yet (price coming soon).` });
          return;
        }

        let optionDelta = 0;
        let matchedOption: string | undefined;
        if (selectedOption && Array.isArray(menuItem.options) && menuItem.options.length > 0) {
          const foundOpt = menuItem.options.find((o) => o.name === selectedOption);
          if (!foundOpt) {
            res.status(400).json({ error: `Invalid option "${selectedOption}" for ${menuItem.name}.` });
            return;
          }
          optionDelta = Number(foundOpt.priceDelta) || 0;
          matchedOption = foundOpt.name;
        }

        const unitPrice = Math.max(1, Math.round(menuItem.price + optionDelta));
        const lineTotal = unitPrice * quantity;
        subtotal += lineTotal;

        computedItems.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          unitPrice,
          quantity,
          ...(matchedOption ? { selectedOption: matchedOption } : {}),
          lineTotal,
        });
      }

      // Server-side delivery fee calculation
      let deliveryFee = 0;
      let deliveryAreaName = '';
      if (orderType === 'delivery') {
        if (!cafeConfig.deliveryAreas || cafeConfig.deliveryAreas.length === 0) {
          res.status(400).json({ error: 'Delivery areas are not configured yet. Please choose Dine-in or Pickup.' });
          return;
        }
        const matchedArea = cafeConfig.deliveryAreas.find((a) => a.id === deliveryAreaId);
        if (!matchedArea) {
          res.status(400).json({ error: 'Please select a valid Dhaka delivery area.' });
          return;
        }
        if (deliveryAddress.length < 6) {
          res.status(400).json({ error: 'Please enter your complete delivery address.' });
          return;
        }
        deliveryFee = Math.max(0, Math.round(Number(matchedArea.fee) || 0));
        deliveryAreaName = matchedArea.name;
      }

      const vatAmount = Math.round(subtotal * 0.05 * 100) / 100;
      const total = Math.round(subtotal + vatAmount + deliveryFee);

      // Reject duplicate Transaction IDs for manual online payments
      let txKey: string | null = null;
      if (paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'bank') {
        const normalizedTx = transactionId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
        if (normalizedTx.length < 3) {
          res.status(400).json({ error: 'Transaction ID format is invalid.' });
          return;
        }
        txKey = `${paymentMethod}_${normalizedTx}`.slice(0, 120);
        const alreadyUsed = await checkTransactionIdExists(txKey);
        if (alreadyUsed) {
          res.status(409).json({
            error: 'This Transaction ID has already been submitted with an earlier order. Please check your receipt or contact the cafe.',
          });
          return;
        }
      }

      const orderId = `ord_${crypto.randomBytes(8).toString('hex')}`;
      const trackingToken = crypto.randomBytes(16).toString('hex');
      const orderCode = `KK-${crypto.randomInt(1000, 9999)}`;
      const isManualOnline = paymentMethod !== 'pay_at_counter_cod';

      const orderStatus = isManualOnline ? 'payment_checking' : 'placed';
      const paymentStatus = isManualOnline ? 'payment_checking' : 'unpaid';

      const orderDocData: Record<string, unknown> = {
        orderCode,
        trackingToken,
        customerName,
        customerPhone,
        orderType,
        ...(orderType === 'dine_in' ? { tableNumber } : {}),
        ...(orderType === 'pickup' ? { pickupTime } : {}),
        ...(orderType === 'delivery' ? { deliveryAreaId, deliveryAreaName, deliveryAddress } : {}),
        ...(note ? { note } : {}),
        items: computedItems,
        subtotal,
        vatAmount,
        deliveryFee,
        total,
        paymentMethod,
        paymentStatus,
        ...(senderNumber ? { senderNumber } : {}),
        ...(transactionId ? { transactionId } : {}),
        orderStatus,
        serverComputed: true,
      };

      const trackingDocData: Record<string, unknown> = {
        orderId,
        orderCode,
        orderType,
        ...(orderType === 'dine_in' ? { tableNumber } : {}),
        ...(orderType === 'pickup' ? { pickupTime } : {}),
        ...(orderType === 'delivery' ? { deliveryAreaName } : {}),
        items: computedItems,
        subtotal,
        vatAmount,
        deliveryFee,
        total,
        paymentMethod,
        paymentStatus,
        orderStatus,
      };

      const docPrefix = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
      const writes: Array<Record<string, unknown>> = [
        {
          update: {
            name: `${docPrefix}/orders/${orderId}`,
            fields: toFirestoreFields(orderDocData),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        {
          update: {
            name: `${docPrefix}/orderTracking/${trackingToken}`,
            fields: toFirestoreFields(trackingDocData),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ];

      if (txKey) {
        writes.push({
          update: {
            name: `${docPrefix}/usedTransactionIds/${txKey}`,
            fields: toFirestoreFields({
              orderId,
              paymentMethod,
            }),
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        });
      }

      const commitRes = await fetch(
        `${FIRESTORE_BASE}:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ writes }),
        }
      );

      if (!commitRes.ok) {
        const errText = await commitRes.text();
        if (errText.includes('ALREADY_EXISTS') && txKey) {
          res.status(409).json({ error: 'This Transaction ID has already been used.' });
          return;
        }
        console.error('Firestore commit failed:', errText);
        res.status(500).json({ error: 'Could not save order right now. Please try again.' });
        return;
      }

      res.status(201).json({
        orderId,
        orderCode,
        trackingToken,
        subtotal,
        vatAmount,
        deliveryFee,
        total,
        orderStatus,
        paymentStatus,
        demoMode: true,
        paymentNotice: isManualOnline
          ? 'Payment checking / demo — do not send real money.'
          : 'Demo order placed — no real payment was processed.',
      });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'Unexpected error while creating order.' });
    }
  });

  app.post('/api/reservations', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`reservations:${ip}`, 6, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reservation requests. Please try again shortly.' });
      return;
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const customerName = sanitizeText(body.customerName, 80);
      const customerPhone = normalizeBDPhone(sanitizeText(body.customerPhone, 20));
      const partySizeRaw = Number(body.partySize);
      const partySize = Number.isInteger(partySizeRaw) ? partySizeRaw : 0;
      const date = sanitizeText(body.date, 20);
      const time = sanitizeText(body.time, 20);
      const note = sanitizeText(body.note, 300);

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your name.' });
        return;
      }
      if (!BD_PHONE_REGEX.test(customerPhone)) {
        res.status(400).json({ error: 'Please enter a valid Bangladeshi mobile number.' });
        return;
      }
      if (partySize < 1 || partySize > 30) {
        res.status(400).json({ error: 'Party size must be between 1 and 30 guests.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ error: 'Please select a valid reservation date.' });
        return;
      }
      if (time.length < 3) {
        res.status(400).json({ error: 'Please select a reservation time.' });
        return;
      }

      const reservationId = `res_${crypto.randomBytes(8).toString('hex')}`;
      const docPrefix = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

      const commitRes = await fetch(
        `${FIRESTORE_BASE}:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            writes: [
              {
                update: {
                  name: `${docPrefix}/reservations/${reservationId}`,
                  fields: toFirestoreFields({
                    customerName,
                    customerPhone,
                    partySize,
                    date,
                    time,
                    ...(note ? { note } : {}),
                    status: 'pending',
                  }),
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                  { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
                ],
              },
            ],
          }),
        }
      );

      if (!commitRes.ok) {
        const errText = await commitRes.text();
        console.error('Reservation commit failed:', errText);
        res.status(500).json({ error: 'Could not submit reservation request.' });
        return;
      }

      res.status(201).json({ reservationId, status: 'pending' });
    } catch (err) {
      console.error('Reservation error:', err);
      res.status(500).json({ error: 'Unexpected error while submitting reservation.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`K-Klock Cafe server running on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
