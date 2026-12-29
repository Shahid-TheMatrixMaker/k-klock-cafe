import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { DEFAULT_CAFE_CONFIG, INITIAL_MENU_ITEMS } from '../data/initialMenu.ts';
import { auth, db, handleFirestoreError, OperationType, toEmailKey } from '../lib/firebase.ts';
import type { CafeConfig, CartItem, Language, MenuItem, OrderType } from '../types.ts';

const OWNER_EMAIL = 'shahidraj09126@gmail.com';
const CART_STORAGE_KEY = 'kklock_cart_v1';
const LANG_STORAGE_KEY = 'kklock_lang_v1';
const TABLE_STORAGE_KEY = 'kklock_table_v1';

interface CafeContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  config: CafeConfig;
  menuItems: MenuItem[];
  hasFirestoreMenu: boolean;
  loadingStore: boolean;
  refreshStoreData: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (item: MenuItem, quantity?: number, selectedOption?: string) => void;
  updateCartQty: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  prefilledTable: string;
  setPrefilledTable: (table: string) => void;
  preferredOrderType: OrderType;
  setPreferredOrderType: (type: OrderType) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  authReady: boolean;
  user: User | null;
  staffLoading: boolean;
  isStaff: boolean;
  isOwner: boolean;
  staffRole: 'owner' | 'staff' | null;
}

const CafeContext = createContext<CafeContextValue | null>(null);

export function CafeProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [config, setConfig] = useState<CafeConfig>(DEFAULT_CAFE_CONFIG);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [hasFirestoreMenu, setHasFirestoreMenu] = useState(false);
  const [loadingStore, setLoadingStore] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((c) => c && typeof c.menuItemId === 'string' && Number(c.unitPrice) > 0 && Number(c.quantity) > 0)
        : [];
    } catch {
      return [];
    }
  });

  const [prefilledTable, setPrefilledTableState] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tParam = params.get('table')?.trim() || '';
      if (tParam) {
        localStorage.setItem(TABLE_STORAGE_KEY, tParam.slice(0, 20));
        return tParam.slice(0, 20);
      }
      return localStorage.getItem(TABLE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [preferredOrderType, setPreferredOrderType] = useState<OrderType>(() =>
    prefilledTable ? 'dine_in' : 'dine_in'
  );
  const [cartOpen, setCartOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffRole, setStaffRole] = useState<'owner' | 'staff' | null>(null);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.setAttribute('data-lang', next);
    document.documentElement.lang = next === 'bn' ? 'bn' : 'en';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const setPrefilledTable = useCallback((table: string) => {
    const clean = table.trim().slice(0, 20);
    setPrefilledTableState(clean);
    try {
      if (clean) localStorage.setItem(TABLE_STORAGE_KEY, clean);
      else localStorage.removeItem(TABLE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshStoreData = useCallback(async () => {
    setLoadingStore(true);
    try {
      // Load public config
      try {
        const cfgSnap = await getDoc(doc(db, 'cafeConfig', 'public'));
        if (cfgSnap.exists()) {
          const data = cfgSnap.data() as Partial<CafeConfig>;
          setConfig({
            ...DEFAULT_CAFE_CONFIG,
            ...data,
            bkash: { ...DEFAULT_CAFE_CONFIG.bkash, ...(data.bkash || {}) },
            nagad: { ...DEFAULT_CAFE_CONFIG.nagad, ...(data.nagad || {}) },
            bank: { ...DEFAULT_CAFE_CONFIG.bank, ...(data.bank || {}) },
            deliveryAreas: Array.isArray(data.deliveryAreas) ? data.deliveryAreas : [],
          });
        }
      } catch (err) {
        console.warn('Using default cafe config:', err);
      }

      // Load menu items
      try {
        const q = query(collection(db, 'menuItems'), orderBy('sortOrder', 'asc'), limit(150));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docs = snap.docs.map((d) => ({ ...(d.data() as Omit<MenuItem, 'id'>), id: d.id }));
          setMenuItems(docs);
          setHasFirestoreMenu(true);
        } else {
          setMenuItems(INITIAL_MENU_ITEMS);
          setHasFirestoreMenu(false);
        }
      } catch (err) {
        console.warn('Using bundled menu items:', err);
        setMenuItems(INITIAL_MENU_ITEMS);
      }
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    void refreshStoreData();
  }, [refreshStoreData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser || !nextUser.email || !nextUser.emailVerified) {
        setStaffRole(null);
        setStaffLoading(false);
        return;
      }

      const normalizedEmail = nextUser.email.toLowerCase();
      if (normalizedEmail === OWNER_EMAIL) {
        setStaffRole('owner');
        setStaffLoading(false);
        return;
      }

      setStaffLoading(true);
      try {
        const emailKey = toEmailKey(normalizedEmail);
        const staffDoc = await getDoc(doc(db, 'staffUsers', emailKey));
        if (staffDoc.exists()) {
          const data = staffDoc.data() as { active?: boolean; role?: 'owner' | 'staff' };
          if (data.active && (data.role === 'owner' || data.role === 'staff')) {
            setStaffRole(data.role);
          } else {
            setStaffRole(null);
          }
        } else {
          setStaffRole(null);
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, `staffUsers/${toEmailKey(normalizedEmail)}`);
        } catch {
          setStaffRole(null);
        }
      } finally {
        setStaffLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const addToCart = useCallback((item: MenuItem, quantity = 1, selectedOption?: string) => {
    if (item.soldOut || item.orderable === false || !item.price || item.price <= 0) return;

    const matchedOpt =
      selectedOption && item.options?.length
        ? item.options.find((o) => o.name === selectedOption)
        : undefined;
    const optionDelta = matchedOpt ? Number(matchedOpt.priceDelta) || 0 : 0;
    const unitPrice = Math.max(1, Math.round(item.price + optionDelta));
    const key = `${item.id}::${matchedOpt?.name || 'default'}`;

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + quantity) };
        return next;
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          nameBn: item.nameBn,
          imageUrl: item.imageUrl,
          unitPrice,
          quantity: Math.min(50, Math.max(1, quantity)),
          selectedOption: matchedOpt?.name,
          optionPriceDelta: optionDelta,
        },
      ];
    });
  }, []);

  const updateCartQty = useCallback((key: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) return prev.filter((c) => c.key !== key);
      return prev.map((c) => (c.key === key ? { ...c, quantity: Math.min(50, quantity) } : c));
    });
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.unitPrice * c.quantity, 0),
    [cart]
  );

  const value: CafeContextValue = {
    lang,
    setLang,
    config,
    menuItems,
    hasFirestoreMenu,
    loadingStore,
    refreshStoreData,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    prefilledTable,
    setPrefilledTable,
    preferredOrderType,
    setPreferredOrderType,
    cartOpen,
    setCartOpen,
    authReady,
    user,
    staffLoading,
    isStaff: staffRole === 'owner' || staffRole === 'staff',
    isOwner: staffRole === 'owner',
    staffRole,
  };

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe() {
  const ctx = useContext(CafeContext);
  if (!ctx) throw new Error('useCafe must be used inside CafeProvider');
  return ctx;
}
