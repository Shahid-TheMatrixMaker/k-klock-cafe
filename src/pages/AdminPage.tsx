import { LogOut, Printer, Volume2, VolumeX } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminMenuTab } from '../components/AdminMenuTab.tsx';
import { AdminSettingsTab } from '../components/AdminSettingsTab.tsx';
import { useCafe } from '../context/CafeContext.tsx';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../data/translations.ts';
import { getDhakaClock } from '../lib/dhakaTime.ts';
import {
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase.ts';
import type { OrderRecord, OrderStatus, PaymentStatus, ReservationRecord, ReservationStatus } from '../types.ts';

type AdminTab = 'orders' | 'menu' | 'reservations' | 'reports' | 'settings';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore browser autoplay restriction
  }
}

function toDateObj(ts: unknown): Date | null {
  if (!ts) return null;
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function AdminPage() {
  const { authReady, user, staffLoading, isStaff, staffRole, config } = useCafe();
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [printOrder, setPrintOrder] = useState<OrderRecord | null>(null);
  const [authError, setAuthError] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isStaff) return;

    const ordersQuery = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<OrderRecord, 'id'>),
          id: d.id,
        }));

        if (knownOrderIdsRef.current === null) {
          knownOrderIdsRef.current = new Set(list.map((o) => o.id));
        } else {
          const hasNew = list.some((o) => !knownOrderIdsRef.current!.has(o.id));
          if (hasNew && soundEnabled) {
            playOrderChime();
          }
          knownOrderIdsRef.current = new Set(list.map((o) => o.id));
        }

        setOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const resQuery = query(
      collection(db, 'reservations'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubRes = onSnapshot(
      resQuery,
      (snap) => {
        setReservations(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<ReservationRecord, 'id'>),
            id: d.id,
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'reservations');
      }
    );

    return () => {
      unsubOrders();
      unsubRes();
    };
  }, [authReady, user, isStaff, soundEnabled]);

  const updateOrderState = async (
    order: OrderRecord,
    nextOrderStatus: OrderStatus,
    nextPaymentStatus: PaymentStatus
  ) => {
    setActionBusy(order.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        orderStatus: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', order.trackingToken), {
        orderStatus: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setActionBusy(null);
    }
  };

  const updateReservationStatus = async (resId: string, status: ReservationStatus) => {
    setActionBusy(resId);
    try {
      await updateDoc(doc(db, 'reservations', resId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${resId}`);
    } finally {
      setActionBusy(null);
    }
  };

  const dhakaToday = getDhakaClock().formattedDate;
  const report = useMemo(() => {
    let todaySales = 0;
    let todayPaidCount = 0;
    const byMethod: Record<string, { count: number; total: number }> = {
      bkash: { count: 0, total: 0 },
      nagad: { count: 0, total: 0 },
      bank: { count: 0, total: 0 },
      pay_at_counter_cod: { count: 0, total: 0 },
    };
    const itemCounts = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of orders) {
      const isPaid = o.paymentStatus === 'verified' || o.paymentStatus === 'cash_received';
      if (!isPaid || o.orderStatus === 'cancelled') continue;

      const created = toDateObj(o.createdAt);
      const orderDhakaDate = created
        ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(created)
        : dhakaToday;

      if (orderDhakaDate === dhakaToday) {
        todaySales += o.total;
        todayPaidCount += 1;
      }

      if (!byMethod[o.paymentMethod]) byMethod[o.paymentMethod] = { count: 0, total: 0 };
      byMethod[o.paymentMethod].count += 1;
      byMethod[o.paymentMethod].total += o.total;

      for (const line of o.items) {
        const cur = itemCounts.get(line.menuItemId) || {
          name: line.name,
          qty: 0,
          revenue: 0,
        };
        cur.qty += line.quantity;
        cur.revenue += line.lineTotal;
        itemCounts.set(line.menuItemId, cur);
      }
    }

    const topItems = Array.from(itemCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);

    return { todaySales, todayPaidCount, byMethod, topItems };
  }, [orders, dhakaToday]);

  if (!authReady || staffLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#6B5D52]">
        Checking staff session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="p-7 bg-[#F3EDE3] border border-[#1C1612]/15 rounded-xl space-y-5 text-center">
          <img
            src="/assets/aistudio/Logo_a7f88cb9.jpg"
            alt="K-Klock Cafe"
            className="w-14 h-14 rounded-full mx-auto object-cover border border-[#1C1612]/15"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1612]">Staff Dashboard</h1>
            <p className="text-sm text-[#3D342C] mt-1">
              Sign in with an approved owner or staff Google account to manage orders, payments, and menu prices.
            </p>
          </div>
          {authError && <p className="text-xs text-[#991B1B]">{authError}</p>}
          <button
            type="button"
            onClick={async () => {
              setAuthError('');
              try {
                await signInWithGoogle();
              } catch (err) {
                setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
              }
            }}
            className="w-full py-3 px-4 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-semibold rounded-lg hover:bg-[#14233B] cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="p-7 bg-[#F3EDE3] border border-[#1C1612]/15 rounded-xl space-y-4 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#1C1612]">Access Restricted</h1>
          <p className="text-sm text-[#3D342C]">
            Signed in as <strong>{user.email}</strong>, which is not on the approved K-Klock Cafe staff list.
          </p>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-4 py-2.5 border border-[#1C1612]/25 text-xs font-semibold rounded-lg hover:bg-[#FAF7F2] cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const pendingPaymentsCount = orders.filter((o) => o.paymentStatus === 'payment_checking').length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Staff Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#1C1612]/10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A66B24]">
            K-Klock Operations · {staffRole === 'owner' ? 'Owner' : 'Staff'}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1612]">Staff Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#1C1612]/15 rounded-lg text-xs font-semibold bg-[#F3EDE3] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>

          <span className="text-xs text-[#6B5D52] hidden sm:inline">{user.email}</span>

          <button
            type="button"
            onClick={() => signOutUser()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#1C1612]/15 rounded-lg text-xs font-semibold hover:bg-[#F3EDE3] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'menu', label: 'Menu & Prices' },
            { id: 'reservations', label: `Reservations (${reservations.length})` },
            { id: 'reports', label: 'Reports' },
            { id: 'settings', label: 'Settings & Staff' },
          ] as const
        ).map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              tab === tItem.id
                ? 'bg-[#1A2E4C] text-[#FAF7F2]'
                : 'bg-[#F3EDE3] text-[#3D342C] hover:text-[#1C1612]'
            }`}
          >
            {tItem.label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {pendingPaymentsCount > 0 && (
            <div className="p-3.5 rounded-xl bg-[#A66B24]/15 border border-[#A66B24]/30 text-xs font-semibold text-[#1C1612]">
              {pendingPaymentsCount} order(s) marked &ldquo;Payment checking / demo&rdquo; (demo manual verification — no real money charged).
            </div>
          )}

          {orders.length === 0 ? (
            <div className="py-16 text-center border border-[#1C1612]/10 rounded-xl bg-[#F3EDE3]/40">
              <p className="font-serif text-2xl font-semibold text-[#1C1612]">No orders yet</p>
              <p className="text-xs text-[#6B5D52] mt-1">
                New customer orders will appear here live with an audio chime.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const busy = actionBusy === order.id;
                const created = toDateObj(order.createdAt);
                const timeStr = created
                  ? new Intl.DateTimeFormat('en-US', {
                      timeZone: 'Asia/Dhaka',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    }).format(created)
                  : '';

                return (
                  <div
                    key={order.id}
                    className="p-5 bg-[#FAF7F2] border border-[#1C1612]/15 rounded-xl space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-[#1C1612]/10">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5D52]">
                          <span className="font-bold text-sm text-[#1C1612] tabular-nums">
                            #{order.orderCode}
                          </span>
                          <span>·</span>
                          <span>{timeStr}</span>
                          <span>·</span>
                          <span className="font-semibold text-[#1A2E4C]">
                            {ORDER_STATUS_LABELS[order.orderStatus]?.en || order.orderStatus}
                          </span>
                          <span>·</span>
                          <span
                            className={
                              order.paymentStatus === 'payment_checking'
                                ? 'font-semibold text-[#A66B24]'
                                : order.paymentStatus === 'rejected'
                                ? 'font-semibold text-[#991B1B]'
                                : 'font-semibold text-[#2F5238]'
                            }
                          >
                            {PAYMENT_STATUS_LABELS[order.paymentStatus]?.en || order.paymentStatus}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-[#1C1612] mt-1">
                          {order.customerName} · <span className="tabular-nums">{order.customerPhone}</span>
                        </p>
                        <p className="text-xs text-[#3D342C] mt-0.5">
                          {order.orderType === 'dine_in'
                            ? `Dine-in · Table ${order.tableNumber || '—'}`
                            : order.orderType === 'pickup'
                            ? `Pickup · ${order.pickupTime || ''}`
                            : `Delivery · ${order.deliveryAreaName || ''} — ${order.deliveryAddress || ''}`}
                        </p>
                        {order.note && (
                          <p className="text-xs text-[#6B5D52] mt-1">Note: {order.note}</p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-lg font-bold text-[#1C1612] tabular-nums">
                          ৳{order.total.toLocaleString('en-BD')}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setPrintOrder(order);
                            window.setTimeout(() => window.print(), 100);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A2E4C] hover:underline mt-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Receipt</span>
                        </button>
                      </div>
                    </div>

                    {/* Line items */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        {order.items.map((line, i) => (
                          <div key={i} className="flex justify-between">
                            <span>
                              <strong className="tabular-nums">{line.quantity}×</strong> {line.name}
                              {line.selectedOption ? ` (${line.selectedOption})` : ''}
                            </span>
                            <span className="tabular-nums">৳{line.lineTotal}</span>
                          </div>
                        ))}
                      </div>

                      {/* Manual Payment Verification Box */}
                      <div className="p-3 rounded-lg bg-[#F3EDE3] space-y-2">
                        <p className="font-semibold text-[#1C1612] uppercase">
                          Payment: {order.paymentMethod.replace(/_/g, ' ')}
                        </p>
                        {order.senderNumber && (
                          <p className="tabular-nums">Sender: {order.senderNumber}</p>
                        )}
                        {order.transactionId && (
                          <p className="font-mono font-semibold text-[#1C1612]">
                            TrxID / Ref: {order.transactionId}
                          </p>
                        )}

                        {order.paymentStatus === 'payment_checking' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => updateOrderState(order, 'confirmed', 'verified')}
                              className="px-3 py-1.5 bg-[#2F5238] text-[#FAF7F2] font-semibold rounded cursor-pointer"
                            >
                              Verify Payment
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => updateOrderState(order, 'cancelled', 'rejected')}
                              className="px-3 py-1.5 bg-[#991B1B] text-[#FAF7F2] font-semibold rounded cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}

                        {order.paymentMethod === 'pay_at_counter_cod' &&
                          order.paymentStatus === 'unpaid' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                updateOrderState(order, order.orderStatus, 'cash_received')
                              }
                              className="px-3 py-1.5 bg-[#2F5238] text-[#FAF7F2] font-semibold rounded cursor-pointer"
                            >
                              Mark Cash Received
                            </button>
                          )}
                      </div>
                    </div>

                    {/* Kitchen Status Buttons */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#1C1612]/10">
                      {(
                        [
                          { status: 'confirmed', label: 'Confirm' },
                          { status: 'preparing', label: 'Preparing' },
                          { status: 'ready', label: 'Ready' },
                          { status: 'completed', label: 'Complete' },
                          { status: 'cancelled', label: 'Cancel' },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.status}
                          type="button"
                          disabled={busy || order.orderStatus === btn.status}
                          onClick={() =>
                            updateOrderState(order, btn.status, order.paymentStatus)
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-40 ${
                            order.orderStatus === btn.status
                              ? 'bg-[#1A2E4C] text-[#FAF7F2] border-[#1A2E4C]'
                              : 'bg-[#FAF7F2] text-[#1C1612] border-[#1C1612]/20 hover:bg-[#F3EDE3]'
                          }`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MENU TAB */}
      {tab === 'menu' && <AdminMenuTab />}

      {/* RESERVATIONS TAB */}
      {tab === 'reservations' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">Table Reservations</h2>
          {reservations.length === 0 ? (
            <div className="py-12 text-center border border-[#1C1612]/10 rounded-xl bg-[#F3EDE3]/40 text-sm text-[#6B5D52]">
              No reservation requests yet.
            </div>
          ) : (
            <div className="space-y-3">
              {reservations.map((r) => (
                <div
                  key={r.id}
                  className="p-4 bg-[#FAF7F2] border border-[#1C1612]/15 rounded-xl flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#1C1612]">
                      {r.customerName} · <span className="tabular-nums">{r.customerPhone}</span>
                    </p>
                    <p className="text-xs text-[#3D342C] tabular-nums">
                      {r.partySize} guests · {r.date} at {r.time} · Status:{' '}
                      <strong className="uppercase">{r.status}</strong>
                    </p>
                    {r.note && <p className="text-xs text-[#6B5D52]">Note: {r.note}</p>}
                  </div>

                  <div className="flex gap-2">
                    {(['confirmed', 'declined', 'cancelled'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={actionBusy === r.id || r.status === st}
                        onClick={() => updateReservationStatus(r.id, st)}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#1C1612]/20 rounded-lg hover:bg-[#F3EDE3] disabled:opacity-40 cursor-pointer capitalize"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">Sales Report</h2>
            <p className="text-xs text-[#6B5D52]">
              Counts only orders marked &ldquo;Verified&rdquo; or &ldquo;Cash received&rdquo;. Dhaka date: {dhakaToday}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl">
              <p className="text-xs text-[#6B5D52]">Today&apos;s Verified Sales</p>
              <p className="font-serif text-3xl font-semibold text-[#1C1612] tabular-nums mt-1">
                ৳{report.todaySales.toLocaleString('en-BD')}
              </p>
            </div>
            <div className="p-5 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl">
              <p className="text-xs text-[#6B5D52]">Today&apos;s Paid Orders</p>
              <p className="font-serif text-3xl font-semibold text-[#1C1612] tabular-nums mt-1">
                {report.todayPaidCount}
              </p>
            </div>
            <div className="p-5 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl">
              <p className="text-xs text-[#6B5D52]">bKash + Nagad Verified</p>
              <p className="font-serif text-3xl font-semibold text-[#1C1612] tabular-nums mt-1">
                ৳
                {(
                  report.byMethod.bkash.total + report.byMethod.nagad.total
                ).toLocaleString('en-BD')}
              </p>
            </div>
            <div className="p-5 bg-[#F3EDE3] border border-[#1C1612]/10 rounded-xl">
              <p className="text-xs text-[#6B5D52]">Counter / Cash Received</p>
              <p className="font-serif text-3xl font-semibold text-[#1C1612] tabular-nums mt-1">
                ৳{report.byMethod.pay_at_counter_cod.total.toLocaleString('en-BD')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-3">
              <h3 className="font-serif text-xl font-semibold">Orders by Payment Method</h3>
              <div className="divide-y divide-[#1C1612]/10 text-sm">
                {Object.entries(report.byMethod).map(([method, stat]) => (
                  <div key={method} className="py-2.5 flex justify-between">
                    <span className="capitalize">{method.replace(/_/g, ' ')}</span>
                    <span className="tabular-nums font-semibold">
                      {stat.count} orders · ৳{stat.total.toLocaleString('en-BD')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-3">
              <h3 className="font-serif text-xl font-semibold">Top Verified Items</h3>
              {report.topItems.length === 0 ? (
                <p className="text-xs text-[#6B5D52]">No verified paid orders yet.</p>
              ) : (
                <div className="divide-y divide-[#1C1612]/10 text-sm">
                  {report.topItems.map((it) => (
                    <div key={it.name} className="py-2.5 flex justify-between">
                      <span>{it.name}</span>
                      <span className="tabular-nums font-semibold">
                        {it.qty} sold · ৳{it.revenue.toLocaleString('en-BD')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && <AdminSettingsTab />}

      {/* Printable Thermal Receipt */}
      {printOrder && (
        <div className="hidden print:block print-receipt text-xs font-mono">
          <div className="text-center border-b border-black pb-2 mb-2">
            <p className="text-base font-bold">{config.cafeName}</p>
            <p>{config.address}</p>
            <p>Tel: {config.phone}</p>
          </div>
          <p>Order: #{printOrder.orderCode}</p>
          <p>Customer: {printOrder.customerName} ({printOrder.customerPhone})</p>
          <p>
            Type:{' '}
            {printOrder.orderType === 'dine_in'
              ? `Dine-in Table ${printOrder.tableNumber || ''}`
              : printOrder.orderType === 'pickup'
              ? `Pickup (${printOrder.pickupTime || ''})`
              : `Delivery (${printOrder.deliveryAreaName || ''})`}
          </p>
          <div className="border-t border-b border-black my-2 py-2 space-y-1">
            {printOrder.items.map((line, i) => (
              <div key={i} className="flex justify-between">
                <span>
                  {line.quantity}x {line.name}
                  {line.selectedOption ? ` (${line.selectedOption})` : ''}
                </span>
                <span>৳{line.lineTotal}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>৳{printOrder.subtotal}</span>
            </div>
            {typeof printOrder.vatAmount === 'number' && printOrder.vatAmount > 0 && (
              <div className="flex justify-between">
                <span>VAT (5%)</span>
                <span>৳{printOrder.vatAmount.toFixed(2)}</span>
              </div>
            )}
            {printOrder.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>৳{printOrder.deliveryFee}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm">
              <span>TOTAL</span>
              <span>৳{printOrder.total}</span>
            </div>
          </div>
          <p className="mt-2">
            Payment: {printOrder.paymentMethod} ({printOrder.paymentStatus})
          </p>
          {printOrder.transactionId && <p>TrxID: {printOrder.transactionId}</p>}
          <p className="text-center mt-3">Thank you for visiting K-Klock Cafe</p>
        </div>
      )}
    </div>
  );
}
