/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { MobileCartBar } from './components/MobileCartBar.tsx';
import { CafeProvider, useCafe } from './context/CafeContext.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage, ContactPage, PolicyPage } from './pages/InfoPages.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import { OrderStatusPage } from './pages/OrderStatusPage.tsx';
import { ReservePage } from './pages/ReservePage.tsx';

function getCurrentLocationState() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

function getRouteTitle(pathname: string): string {
  if (pathname === '/menu') return 'Menu & Direct Ordering — K-Klock Cafe, Uttara Dhaka';
  if (pathname === '/checkout') return 'Checkout — K-Klock Cafe';
  if (pathname.startsWith('/order/')) return 'Order Status — K-Klock Cafe';
  if (pathname === '/reserve') return 'Reserve a Table — K-Klock Cafe';
  if (pathname === '/about') return 'Our Story — K-Klock Cafe';
  if (pathname === '/contact') return 'Contact & Location — K-Klock Cafe';
  if (pathname === '/privacy') return 'Privacy Policy (Draft) — K-Klock Cafe';
  if (pathname === '/terms') return 'Terms of Service (Draft) — K-Klock Cafe';
  if (pathname === '/refund-policy') return 'Refund & Cancellation Policy (Draft) — K-Klock Cafe';
  if (pathname === '/admin') return 'Staff Dashboard — K-Klock Cafe';
  return 'K-Klock Cafe — Uttara, Dhaka · Direct Ordering & Menu';
}

function AppShell() {
  const { setPrefilledTable, setPreferredOrderType } = useCafe();
  const [locationState, setLocationState] = useState(getCurrentLocationState);

  const syncTableParam = useCallback(
    (search: string) => {
      const params = new URLSearchParams(search);
      const tableVal = params.get('table')?.trim() || '';
      if (tableVal) {
        setPrefilledTable(tableVal);
        setPreferredOrderType('dine_in');
      }
    },
    [setPrefilledTable, setPreferredOrderType]
  );

  useEffect(() => {
    syncTableParam(locationState.search);
    document.title = getRouteTitle(locationState.pathname);
  }, [locationState.pathname, locationState.search, syncTableParam]);

  useEffect(() => {
    const onPopState = () => {
      setLocationState(getCurrentLocationState());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const targetUrl = new URL(to, window.location.origin);
    const nextPath = targetUrl.pathname || '/';
    const nextSearch = targetUrl.search || '';
    const fullNext = `${nextPath}${nextSearch}`;

    if (fullNext !== `${window.location.pathname}${window.location.search}`) {
      window.history.pushState({}, '', fullNext);
    }
    setLocationState({ pathname: nextPath, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const pathname =
    locationState.pathname.length > 1 && locationState.pathname.endsWith('/')
      ? locationState.pathname.slice(0, -1)
      : locationState.pathname;

  const orderMatch = pathname.match(/^\/order\/([a-f0-9]+)$/);

  let pageContent: React.ReactNode;
  if (pathname === '/' || pathname === '') {
    pageContent = <HomePage navigate={navigate} />;
  } else if (pathname === '/menu') {
    pageContent = <MenuPage />;
  } else if (pathname === '/checkout') {
    pageContent = <CheckoutPage navigate={navigate} />;
  } else if (orderMatch) {
    pageContent = <OrderStatusPage trackingToken={orderMatch[1]} navigate={navigate} />;
  } else if (pathname === '/reserve') {
    pageContent = <ReservePage />;
  } else if (pathname === '/about') {
    pageContent = <AboutPage navigate={navigate} />;
  } else if (pathname === '/contact') {
    pageContent = <ContactPage />;
  } else if (pathname === '/privacy') {
    pageContent = <PolicyPage type="privacy" />;
  } else if (pathname === '/terms') {
    pageContent = <PolicyPage type="terms" />;
  } else if (pathname === '/refund-policy') {
    pageContent = <PolicyPage type="refund" />;
  } else if (pathname === '/admin') {
    pageContent = <AdminPage />;
  } else {
    pageContent = <HomePage navigate={navigate} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1612] overflow-x-clip">
      <div className="print:hidden">
        <Header currentPath={pathname} navigate={navigate} />
      </div>

      <main className="flex-1">{pageContent}</main>

      <div className="print:hidden">
        <Footer navigate={navigate} />
      </div>

      <div className="print:hidden">
        <CartDrawer navigate={navigate} />
      </div>

      <MobileCartBar currentPath={pathname} navigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CafeProvider>
        <AppShell />
      </CafeProvider>
    </ErrorBoundary>
  );
}
