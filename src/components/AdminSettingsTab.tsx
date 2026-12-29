import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useCafe } from '../context/CafeContext.tsx';
import { db, handleFirestoreError, OperationType, toEmailKey } from '../lib/firebase.ts';
import type { CafeConfig, DeliveryArea, MobileWalletAccountType, StaffUser } from '../types.ts';

export function AdminSettingsTab() {
  const { config, refreshStoreData, isOwner } = useCafe();
  const [draft, setDraft] = useState<CafeConfig>(config);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // New delivery area form
  const [areaName, setAreaName] = useState('');
  const [areaNameBn, setAreaNameBn] = useState('');
  const [areaFee, setAreaFee] = useState('60');

  // Staff list (owner-managed)
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'owner'>('staff');
  const [staffMsg, setStaffMsg] = useState('');

  useEffect(() => {
    setDraft(config);
  }, [config]);

  useEffect(() => {
    const loadStaff = async () => {
      try {
        const snap = await getDocs(collection(db, 'staffUsers'));
        setStaffList(snap.docs.map((d) => ({ ...(d.data() as Omit<StaffUser, 'id'>), id: d.id })));
      } catch (err) {
        console.warn('Could not load staff list:', err);
      }
    };
    void loadStaff();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await setDoc(doc(db, 'cafeConfig', 'public'), {
        cafeName: draft.cafeName.trim() || 'K-Klock Cafe',
        address: draft.address.trim(),
        addressConfirmed: Boolean(draft.addressConfirmed),
        phone: draft.phone.trim(),
        facebookUrl: draft.facebookUrl.trim(),
        hoursConfirmed: Boolean(draft.hoursConfirmed),
        openingTime: draft.openingTime || '09:00',
        closingTime: draft.closingTime || '23:00',
        hoursNote: draft.hoursNote.trim(),
        holidayClosed: Boolean(draft.holidayClosed),
        holidayMessage: draft.holidayMessage.trim(),
        onlineOrderingEnabled: Boolean(draft.onlineOrderingEnabled),
        deliveryAreas: draft.deliveryAreas.slice(0, 25),
        bkash: {
          enabled: Boolean(draft.bkash.enabled),
          number: draft.bkash.number.trim(),
          accountType: draft.bkash.accountType,
        },
        nagad: {
          enabled: Boolean(draft.nagad.enabled),
          number: draft.nagad.number.trim(),
          accountType: draft.nagad.accountType,
        },
        bank: {
          enabled: Boolean(draft.bank.enabled),
          accountName: draft.bank.accountName.trim(),
          accountNumber: draft.bank.accountNumber.trim(),
          bankName: draft.bank.bankName.trim(),
          branchName: draft.bank.branchName.trim(),
        },
        codEnabled: Boolean(draft.codEnabled),
        updatedAt: serverTimestamp(),
      });
      await refreshStoreData();
      setSavedMsg('Store settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'cafeConfig/public');
    } finally {
      setSaving(false);
    }
  };

  const addDeliveryArea = () => {
    const clean = areaName.trim();
    if (!clean) return;
    const newArea: DeliveryArea = {
      id: `${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
      name: clean,
      nameBn: areaNameBn.trim() || undefined,
      fee: Math.max(0, Math.round(Number(areaFee) || 0)),
    };
    setDraft((prev) => ({
      ...prev,
      deliveryAreas: [...prev.deliveryAreas, newArea].slice(0, 25),
    }));
    setAreaName('');
    setAreaNameBn('');
    setAreaFee('60');
  };

  const removeDeliveryArea = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      deliveryAreas: prev.deliveryAreas.filter((a) => a.id !== id),
    }));
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    const email = staffEmail.trim().toLowerCase();
    const displayName = staffName.trim() || email.split('@')[0];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    const key = toEmailKey(email);
    setStaffMsg('');
    try {
      await setDoc(doc(db, 'staffUsers', key), {
        email,
        displayName: displayName.slice(0, 80),
        role: staffRole,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const snap = await getDocs(collection(db, 'staffUsers'));
      setStaffList(snap.docs.map((d) => ({ ...(d.data() as Omit<StaffUser, 'id'>), id: d.id })));
      setStaffEmail('');
      setStaffName('');
      setStaffMsg(`Approved ${email} (${staffRole}).`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `staffUsers/${key}`);
    }
  };

  const handleRemoveStaff = async (id: string) => {
    if (!isOwner) return;
    try {
      await deleteDoc(doc(db, 'staffUsers', id));
      setStaffList((prev) => prev.filter((s) => s.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `staffUsers/${id}`);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSaveConfig} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">Cafe Settings</h2>
            <p className="text-xs text-[#6B5D52]">
              Checkout runs in demo / test mode for this portfolio showcase. Save after making changes.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#14233B] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        {savedMsg && (
          <div className="p-3 rounded-lg bg-[#2F5238]/10 border border-[#2F5238]/25 text-xs font-semibold text-[#2F5238]">
            {savedMsg}
          </div>
        )}

        {/* General & Hours */}
        <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-4">
          <h3 className="font-serif text-xl font-semibold text-[#1C1612]">Hours, Location &amp; Ordering</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Address</label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
              <label className="inline-flex items-center gap-2 text-xs text-[#3D342C] mt-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.addressConfirmed}
                  onChange={(e) => setDraft({ ...draft, addressConfirmed: e.target.checked })}
                  className="accent-[#1A2E4C]"
                />
                <span>Address confirmed (removes &ldquo;to be confirmed&rdquo; note)</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#1C1612]/10">
            <div>
              <label className="block text-xs font-medium mb-1">Opening Time</label>
              <input
                type="time"
                value={draft.openingTime}
                onChange={(e) => setDraft({ ...draft, openingTime: e.target.value })}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Closing Time</label>
              <input
                type="time"
                value={draft.closingTime}
                onChange={(e) => setDraft({ ...draft, closingTime: e.target.value })}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hours Note (optional)</label>
              <input
                type="text"
                value={draft.hoursNote}
                onChange={(e) => setDraft({ ...draft, hoursNote: e.target.value })}
                placeholder="e.g. Friday opens 2 PM"
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.hoursConfirmed}
                onChange={(e) => setDraft({ ...draft, hoursConfirmed: e.target.checked })}
                className="accent-[#1A2E4C]"
              />
              <span>Hours confirmed (shows live Open/Closed status)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.onlineOrderingEnabled}
                onChange={(e) => setDraft({ ...draft, onlineOrderingEnabled: e.target.checked })}
                className="accent-[#1A2E4C]"
              />
              <span>Online ordering active</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.holidayClosed}
                onChange={(e) => setDraft({ ...draft, holidayClosed: e.target.checked })}
                className="accent-[#991B1B]"
              />
              <span className="text-[#991B1B] font-medium">Holiday close today</span>
            </label>
          </div>

          {draft.holidayClosed && (
            <div>
              <label className="block text-xs font-medium mb-1">Holiday Notice Message</label>
              <input
                type="text"
                value={draft.holidayMessage}
                onChange={(e) => setDraft({ ...draft, holidayMessage: e.target.value })}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>
          )}
        </div>

        {/* Manual Payments (Version 1) */}
        <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1C1612]">
              Payment Methods (Demo Mode — Live Gateways Disabled)
            </h3>
            <p className="text-xs text-[#6B5D52]">
              For this free portfolio showcase, checkout displays bKash, Nagad, Bank Transfer, and Cash as clearly labelled demo options with no real account numbers. Live merchant APIs are disabled and require no secrets or billing.
            </p>
          </div>

          {/* bKash */}
          <div className="p-4 rounded-lg bg-[#F3EDE3]/60 border border-[#1C1612]/10 space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={draft.bkash.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, bkash: { ...draft.bkash, enabled: e.target.checked } })
                }
                className="accent-[#1A2E4C]"
              />
              <span>Enable bKash</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="bKash Number (01XXXXXXXXX)"
                value={draft.bkash.number}
                onChange={(e) =>
                  setDraft({ ...draft, bkash: { ...draft.bkash, number: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
              <select
                value={draft.bkash.accountType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    bkash: {
                      ...draft.bkash,
                      accountType: e.target.value as MobileWalletAccountType,
                    },
                  })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              >
                <option value="merchant">Merchant (Payment)</option>
                <option value="personal">Personal (Send Money)</option>
                <option value="agent">Agent / Retail (Send Money)</option>
              </select>
            </div>
          </div>

          {/* Nagad */}
          <div className="p-4 rounded-lg bg-[#F3EDE3]/60 border border-[#1C1612]/10 space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={draft.nagad.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, nagad: { ...draft.nagad, enabled: e.target.checked } })
                }
                className="accent-[#1A2E4C]"
              />
              <span>Enable Nagad</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Nagad Number (01XXXXXXXXX)"
                value={draft.nagad.number}
                onChange={(e) =>
                  setDraft({ ...draft, nagad: { ...draft.nagad, number: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
              <select
                value={draft.nagad.accountType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    nagad: {
                      ...draft.nagad,
                      accountType: e.target.value as MobileWalletAccountType,
                    },
                  })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              >
                <option value="merchant">Merchant (Payment)</option>
                <option value="personal">Personal (Send Money)</option>
                <option value="agent">Agent / Retail (Send Money)</option>
              </select>
            </div>
          </div>

          {/* Bank */}
          <div className="p-4 rounded-lg bg-[#F3EDE3]/60 border border-[#1C1612]/10 space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={draft.bank.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, bank: { ...draft.bank, enabled: e.target.checked } })
                }
                className="accent-[#1A2E4C]"
              />
              <span>Enable Bank Transfer</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Account Name"
                value={draft.bank.accountName}
                onChange={(e) =>
                  setDraft({ ...draft, bank: { ...draft.bank, accountName: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
              <input
                type="text"
                placeholder="Account Number"
                value={draft.bank.accountNumber}
                onChange={(e) =>
                  setDraft({ ...draft, bank: { ...draft.bank, accountNumber: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
              />
              <input
                type="text"
                placeholder="Bank Name"
                value={draft.bank.bankName}
                onChange={(e) =>
                  setDraft({ ...draft, bank: { ...draft.bank, bankName: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
              <input
                type="text"
                placeholder="Branch Name"
                value={draft.bank.branchName}
                onChange={(e) =>
                  setDraft({ ...draft, bank: { ...draft.bank, branchName: e.target.value } })
                }
                className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.codEnabled}
              onChange={(e) => setDraft({ ...draft, codEnabled: e.target.checked })}
              className="accent-[#1A2E4C]"
            />
            <span>Allow Pay at Counter / Cash on Delivery</span>
          </label>
        </div>

        {/* Delivery Areas */}
        <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-4">
          <h3 className="font-serif text-xl font-semibold text-[#1C1612]">
            Delivery Areas &amp; Fees (BDT)
          </h3>

          {draft.deliveryAreas.length > 0 && (
            <div className="divide-y divide-[#1C1612]/10 border border-[#1C1612]/10 rounded-lg">
              {draft.deliveryAreas.map((area) => (
                <div key={area.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-[#1C1612]">{area.name}</span>
                    {area.nameBn && (
                      <span className="text-xs text-[#6B5D52] ml-2">({area.nameBn})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">৳{area.fee}</span>
                    <button
                      type="button"
                      onClick={() => removeDeliveryArea(area.id)}
                      className="text-[#991B1B] cursor-pointer"
                      aria-label={`Remove ${area.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              placeholder="Area (e.g. Uttara Sector 6)"
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
            />
            <input
              type="text"
              placeholder="Bangla name (optional)"
              value={areaNameBn}
              onChange={(e) => setAreaNameBn(e.target.value)}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
            />
            <input
              type="number"
              min={0}
              placeholder="Fee (BDT)"
              value={areaFee}
              onChange={(e) => setAreaFee(e.target.value)}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
            />
            <button
              type="button"
              onClick={addDeliveryArea}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#F3EDE3] border border-[#1C1612]/20 text-xs font-semibold rounded-lg hover:bg-[#EAE1D2] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Area</span>
            </button>
          </div>
        </div>
      </form>

      {/* Owner-only Staff Google Email Allowlist */}
      {isOwner && (
        <div className="p-5 bg-[#FAF7F2] border border-[#1C1612]/10 rounded-xl space-y-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1C1612]">
              Approved Staff Emails (Google Sign-In)
            </h3>
            <p className="text-xs text-[#6B5D52]">
              Add Google email addresses for counter staff or managers who may access /admin.
            </p>
          </div>

          {staffMsg && (
            <p className="text-xs font-medium text-[#2F5238]">{staffMsg}</p>
          )}

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="email"
              required
              placeholder="staff@gmail.com"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
            />
            <input
              type="text"
              placeholder="Staff Name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as 'staff' | 'owner')}
              className="px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
            >
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Approve Email
            </button>
          </form>

          {staffList.length > 0 && (
            <div className="divide-y divide-[#1C1612]/10 border border-[#1C1612]/10 rounded-lg">
              {staffList.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-[#1C1612]">{s.displayName}</span>
                    <span className="text-xs text-[#6B5D52] ml-2">{s.email}</span>
                    <span className="text-xs text-[#A66B24] ml-2 uppercase">{s.role}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveStaff(s.id)}
                    className="text-xs text-[#991B1B] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
