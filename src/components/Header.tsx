import { useState } from 'react';
import { Menu as MenuIcon, ShoppingBag, X } from 'lucide-react';
import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';

interface HeaderProps {
  currentPath: string;
  navigate: (to: string) => void;
}

export function Header({ currentPath, navigate }: HeaderProps) {
  const { lang, setLang, cartCount, setCartOpen } = useCafe();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { path: '/menu', label: t(lang, 'Menu', 'মেনু') },
    { path: '/reserve', label: t(lang, 'Reserve', 'রিজার্ভেশন') },
    { path: '/about', label: t(lang, 'Story', 'আমাদের গল্প') },
    { path: '/contact', label: t(lang, 'Contact', 'যোগাযোগ') },
    { path: '/admin', label: t(lang, 'Staff', 'অ্যাডমিন') },
  ];

  const handleNav = (to: string) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#1C1612]/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1A2E4C] rounded-md"
        >
          <img
            src="/assets/aistudio/Logo_a7f88cb9.jpg"
            alt="K-Klock Cafe Logo"
            className="w-9 h-9 rounded-full object-cover border border-[#1C1612]/15"
            referrerPolicy="no-referrer"
          />
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1612]">
            K-Klock Cafe
          </span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3D342C]" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-[#1A2E4C] ${
                  active
                    ? 'text-[#1C1612] border-[#1A2E4C] font-semibold'
                    : 'border-transparent hover:text-[#1C1612] hover:border-[#1C1612]/30'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A2E4C] text-[#FAF7F2] text-sm font-medium rounded-lg hover:bg-[#14233B] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            aria-label={t(lang, 'Open cart', 'কার্ট খুলুন')}
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'Cart', 'কার্ট')}</span>
            {cartCount > 0 && (
              <span className="tabular-nums text-xs font-semibold bg-[#FAF7F2] text-[#1A2E4C] px-1.5 py-0.5 rounded">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#1C1612]/15 text-[#1C1612] hover:bg-[#F3EDE3] transition-colors"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#1C1612]/10 bg-[#FAF7F2] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                handleNav(item.path);
              }}
              className={`block py-2.5 px-3 rounded-lg text-base font-medium ${
                currentPath === item.path
                  ? 'bg-[#F3EDE3] text-[#1C1612] font-semibold'
                  : 'text-[#3D342C] hover:bg-[#F3EDE3]/60'
              }`}
            >
              {item.label}
            </a>
          ))}

          <div className="pt-3 mt-2 border-t border-[#1C1612]/10 flex items-center justify-between px-3">
            <span className="text-xs text-[#6B5D52]">{t(lang, 'Language', 'ভাষা')}</span>
            <div className="inline-flex rounded-lg border border-[#1C1612]/15 p-0.5 bg-[#F3EDE3]">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  lang === 'en' ? 'bg-[#FAF7F2] text-[#1C1612] shadow-xs' : 'text-[#6B5D52]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  lang === 'bn' ? 'bg-[#FAF7F2] text-[#1C1612] shadow-xs' : 'text-[#6B5D52]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
