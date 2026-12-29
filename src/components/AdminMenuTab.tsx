import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useCafe } from '../context/CafeContext.tsx';
import { INITIAL_MENU_ITEMS, MENU_CATEGORIES } from '../data/initialMenu.ts';
import { formatItemPrice } from '../lib/dhakaTime.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type { MealPeriod, MenuCategory, MenuItem, MenuOption } from '../types.ts';

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'item'}-${Date.now().toString(36)}`;
}

export function AdminMenuTab() {
  const { lang, menuItems, hasFirestoreMenu, refreshStoreData } = useCafe();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Modal fields
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [category, setCategory] = useState<MenuCategory>('Chicken & Mains');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('all_day');
  const [popular, setPopular] = useState(false);
  const [soldOut, setSoldOut] = useState(false);
  const [optionsText, setOptionsText] = useState('');

  const handlePublishInitialCatalog = async () => {
    setSeeding(true);
    setFeedback('');
    try {
      const batch = writeBatch(db);
      for (const item of INITIAL_MENU_ITEMS) {
        const ref = doc(collection(db, 'menuItems'), item.id);
        batch.set(ref, {
          name: item.name,
          nameBn: item.nameBn || '',
          category: item.category,
          description: item.description || '',
          descriptionBn: item.descriptionBn || '',
          price: item.price,
          ...(item.priceLabel ? { priceLabel: item.priceLabel } : {}),
          orderable: item.orderable !== false,
          imageUrl: item.imageUrl || '',
          soldOut: item.soldOut,
          popular: item.popular,
          mealPeriod: item.mealPeriod,
          options: item.options || [],
          sortOrder: item.sortOrder || 100,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshStoreData();
      setFeedback(`Synced all ${INITIAL_MENU_ITEMS.length} menu items and prices to Firestore.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menuItems');
    } finally {
      setSeeding(false);
    }
  };

  const ensureFirestoreDocAndUpdate = async (
    item: MenuItem,
    patch: Partial<{ price: number; soldOut: boolean; popular: boolean }>
  ) => {
    setSavingId(item.id);
    setFeedback('');
    try {
      if (!hasFirestoreMenu) {
        await setDoc(doc(db, 'menuItems', item.id), {
          name: item.name,
          nameBn: item.nameBn || '',
          category: item.category,
          description: item.description || '',
          descriptionBn: item.descriptionBn || '',
          price: patch.price ?? item.price,
          ...(item.priceLabel ? { priceLabel: item.priceLabel } : {}),
          orderable: item.orderable !== false,
          imageUrl: item.imageUrl || '',
          soldOut: patch.soldOut ?? item.soldOut,
          popular: patch.popular ?? item.popular,
          mealPeriod: item.mealPeriod,
          options: item.options || [],
          sortOrder: item.sortOrder || 100,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'menuItems', item.id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      }
      await refreshStoreData();
      setFeedback(`Updated "${item.name}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `menuItems/${item.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const openEditModal = (item: MenuItem | null) => {
    if (!item) {
      setIsNew(true);
      setEditingItem(null);
      setName('');
      setNameBn('');
      setCategory('Coffee');
      setDescription('');
      setPrice('0');
      setImageUrl('');
      setMealPeriod('all_day');
      setPopular(false);
      setSoldOut(false);
      setOptionsText('');
      return;
    }
    setIsNew(false);
    setEditingItem(item);
    setName(item.name);
    setNameBn(item.nameBn || '');
    setCategory(item.category);
    setDescription(item.description || '');
    setPrice(String(item.price || 0));
    setImageUrl(item.imageUrl || '');
    setMealPeriod(item.mealPeriod);
    setPopular(item.popular);
    setSoldOut(item.soldOut);
    setOptionsText(
      (item.options || []).map((o) => (o.priceDelta ? `${o.name}:${o.priceDelta}` : o.name)).join(', ')
    );
  };

  const parseOptions = (raw: string): MenuOption[] => {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((part) => {
        const [optName, deltaStr] = part.split(':').map((p) => p.trim());
        const priceDelta = Number(deltaStr) || 0;
        return { name: optName.slice(0, 60), priceDelta: Math.max(0, Math.round(priceDelta)) };
      });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 120);
    if (!cleanName) return;

    const parsedPrice = Math.max(0, Math.min(100000, Math.round(Number(price) || 0)));
    const itemId = isNew ? slugifyId(cleanName) : editingItem!.id;
    const parsedOptions = parseOptions(optionsText);

    setSavingId(itemId);
    try {
      if (isNew || !hasFirestoreMenu) {
        await setDoc(doc(db, 'menuItems', itemId), {
          name: cleanName,
          nameBn: nameBn.trim().slice(0, 160),
          category,
          description: description.trim().slice(0, 500),
          descriptionBn: editingItem?.descriptionBn || '',
          price: parsedPrice,
          ...(editingItem?.priceLabel ? { priceLabel: editingItem.priceLabel } : {}),
          orderable: editingItem ? editingItem.orderable !== false : true,
          imageUrl: imageUrl.trim().slice(0, 500),
          soldOut,
          popular,
          mealPeriod,
          options: parsedOptions,
          sortOrder: editingItem?.sortOrder ?? (menuItems.length + 1) * 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'menuItems', itemId), {
          name: cleanName,
          nameBn: nameBn.trim().slice(0, 160),
          category,
          description: description.trim().slice(0, 500),
          price: parsedPrice,
          imageUrl: imageUrl.trim().slice(0, 500),
          soldOut,
          popular,
          mealPeriod,
          options: parsedOptions,
          updatedAt: serverTimestamp(),
        });
      }

      setEditingItem(null);
      setIsNew(false);
      await refreshStoreData();
      setFeedback(`Saved "${cleanName}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `menuItems/${itemId}`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (item: MenuItem) => {
    if (!hasFirestoreMenu) return;
    setSavingId(item.id);
    try {
      await deleteDoc(doc(db, 'menuItems', item.id));
      await refreshStoreData();
      setFeedback(`Deleted "${item.name}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `menuItems/${item.id}`);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#1C1612]">Menu Manager</h2>
          <p className="text-xs text-[#6B5D52] mt-0.5">
            All {menuItems.length} items reflect K-Klock Cafe menu prices. Water is MRP only and non-orderable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handlePublishInitialCatalog}
            className="px-4 py-2 bg-[#A66B24] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#8E591B] disabled:opacity-50 cursor-pointer"
          >
            {seeding
              ? 'Syncing...'
              : hasFirestoreMenu
              ? `Sync ${INITIAL_MENU_ITEMS.length} Menu Prices to Database`
              : `Publish ${INITIAL_MENU_ITEMS.length} Menu Items to Database`}
          </button>
          <button
            type="button"
            onClick={() => openEditModal(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-semibold rounded-lg hover:bg-[#14233B] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-[#F3EDE3] border border-[#1C1612]/15 text-xs font-medium text-[#1C1612]">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto border border-[#1C1612]/10 rounded-xl bg-[#FAF7F2]">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#1C1612]/10 bg-[#F3EDE3] text-xs text-[#6B5D52]">
              <th className="py-3 px-4 font-semibold">Dish</th>
              <th className="py-3 px-4 font-semibold">Category</th>
              <th className="py-3 px-4 font-semibold">Price (BDT)</th>
              <th className="py-3 px-4 font-semibold">Popular</th>
              <th className="py-3 px-4 font-semibold">Sold Out</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C1612]/10">
            {menuItems.map((item) => {
              const draftVal = priceDrafts[item.id] ?? String(item.price || 0);
              const busy = savingId === item.id;

              return (
                <tr key={item.id} className="hover:bg-[#F3EDE3]/40">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#1C1612]">{item.name}</p>
                    <p className="text-xs text-[#6B5D52]">{formatItemPrice(item, lang)}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#3D342C]">{item.category}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={draftVal}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-24 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#1C1612]/20 rounded text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          ensureFirestoreDocAndUpdate(item, {
                            price: Math.max(0, Math.min(100000, Math.round(Number(draftVal) || 0))),
                          })
                        }
                        className="px-2.5 py-1.5 bg-[#1A2E4C] text-[#FAF7F2] text-xs font-medium rounded hover:bg-[#14233B] disabled:opacity-50 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      checked={item.popular}
                      disabled={busy}
                      onChange={(e) =>
                        ensureFirestoreDocAndUpdate(item, { popular: e.target.checked })
                      }
                      aria-label={`Mark ${item.name} popular`}
                      className="w-4 h-4 accent-[#1A2E4C] cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      checked={item.soldOut}
                      disabled={busy}
                      onChange={(e) =>
                        ensureFirestoreDocAndUpdate(item, { soldOut: e.target.checked })
                      }
                      aria-label={`Mark ${item.name} sold out`}
                      className="w-4 h-4 accent-[#991B1B] cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="text-xs font-semibold text-[#1A2E4C] hover:underline mr-3 cursor-pointer"
                    >
                      Edit
                    </button>
                    {hasFirestoreMenu && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(item)}
                        className="text-[#991B1B] hover:opacity-75 inline-flex items-center cursor-pointer"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Item Modal */}
      {(isNew || editingItem) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#1C1612]/50"
            onClick={() => {
              setIsNew(false);
              setEditingItem(null);
            }}
          />
          <form
            onSubmit={handleSaveModal}
            className="relative z-10 w-full max-w-lg bg-[#FAF7F2] rounded-xl border border-[#1C1612]/15 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#1C1612]">
              {isNew ? 'Add Menu Item' : `Edit ${editingItem?.name}`}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Item Name (English)</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bangla Name (optional)</label>
                <input
                  type="text"
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MenuCategory)}
                  className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Price (BDT)</label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm tabular-nums bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Meal Time</label>
                <select
                  value={mealPeriod}
                  onChange={(e) => setMealPeriod(e.target.value as MealPeriod)}
                  className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
                >
                  <option value="all_day">All Day</option>
                  <option value="breakfast">Morning / Breakfast</option>
                  <option value="lunch_afternoon">Lunch &amp; Afternoon</option>
                  <option value="dinner">Evening &amp; Dinner</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Description</label>
              <textarea
                rows={2}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Photo URL (leave empty for clean item-name card)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/assets/aistudio/..."
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Options / Sizes (comma separated, optional :priceDelta, e.g. Regular:0, Large:60)
              </label>
              <input
                type="text"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                placeholder="Yellow Rice:0, Mashed Potato:0"
                className="w-full px-3 py-2 border border-[#1C1612]/20 rounded-lg text-sm bg-[#FAF7F2]"
              />
            </div>

            <div className="flex items-center gap-6 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popular}
                  onChange={(e) => setPopular(e.target.checked)}
                  className="accent-[#1A2E4C]"
                />
                <span>Show in Popular</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={soldOut}
                  onChange={(e) => setSoldOut(e.target.checked)}
                  className="accent-[#991B1B]"
                />
                <span>Sold Out</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsNew(false);
                  setEditingItem(null);
                }}
                className="px-4 py-2 text-xs font-semibold border border-[#1C1612]/20 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(savingId)}
                className="px-5 py-2 text-xs font-semibold bg-[#1A2E4C] text-[#FAF7F2] rounded-lg hover:bg-[#14233B] cursor-pointer"
              >
                Save Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
