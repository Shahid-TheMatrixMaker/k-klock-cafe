import { useCafe } from '../context/CafeContext.tsx';
import { t } from '../data/translations.ts';

interface FooterProps {
  navigate: (to: string) => void;
}

export function Footer({ navigate }: FooterProps) {
  const { lang, setLang, config, cartCount } = useCafe();

  const link = (to: string, label: string) => (
    <a
      href={to}
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
      }}
      className="text-sm text-[#3D342C] hover:text-[#1C1612] hover:underline underline-offset-4 transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className={`border-t border-[#1C1612]/10 bg-[#F3EDE3]/70 mt-16 ${cartCount > 0 ? 'pb-20' : ''}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Logo_a7f88cb9.jpg"
              alt="K-Klock Cafe"
              className="w-10 h-10 rounded-full object-cover border border-[#1C1612]/15"
              referrerPolicy="no-referrer"
            />
            <div>
              <p className="font-serif text-xl font-semibold text-[#1C1612]">{config.cafeName}</p>
              <p className="text-xs text-[#6B5D52]">
                {t(lang, 'Serving good food is an Ibadah', 'উত্তম খাবার পরিবেশন একটি ইবাদত')}
              </p>
            </div>
          </div>
          <p className="text-sm text-[#3D342C] leading-relaxed max-w-sm">
            {config.address}
            {!config.addressConfirmed && (
              <span className="text-[#6B5D52]">
                {' '}
                ({t(lang, 'to be confirmed', 'নিশ্চিতকরণের অপেক্ষায়')})
              </span>
            )}
          </p>
          <p className="text-sm text-[#3D342C] tabular-nums">
            {t(lang, 'Phone', 'ফোন')}:{' '}
            <a href={`tel:${config.phone.replace(/[^+\d]/g, '')}`} className="underline underline-offset-4">
              {config.phone}
            </a>
            {' · '}
            <a
              href={config.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              Facebook
            </a>
          </p>
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wide text-[#6B5D52]">
              {t(lang, 'Cafe', 'ক্যাফে')}
            </p>
            <div className="flex flex-col space-y-2">
              {link('/', t(lang, 'Home', 'হোম'))}
              {link('/menu', t(lang, 'Menu & Order', 'মেনু ও অর্ডার'))}
              {link('/reserve', t(lang, 'Reserve a Table', 'টেবিল রিজার্ভ'))}
              {link('/about', t(lang, 'About Us', 'আমাদের সম্পর্কে'))}
              {link('/contact', t(lang, 'Contact & Map', 'যোগাযোগ ও ম্যাপ'))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wide text-[#6B5D52]">
              {t(lang, 'Policies & Staff', 'নীতিমালা')}
            </p>
            <div className="flex flex-col space-y-2">
              {link('/privacy', t(lang, 'Privacy Policy', 'গোপনীয়তা নীতি'))}
              {link('/terms', t(lang, 'Terms of Service', 'শর্তাবলী'))}
              {link('/refund-policy', t(lang, 'Refund Policy', 'রিফান্ড নীতিমালা'))}
              {link('/admin', t(lang, 'Staff Dashboard', 'স্টাফ ড্যাশবোর্ড'))}
            </div>
          </div>
        </div>

        <div className="md:col-span-3 flex flex-col justify-between items-start md:items-end gap-4">
          <div className="inline-flex rounded-lg border border-[#1C1612]/15 p-0.5 bg-[#FAF7F2]">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-[#1A2E4C] text-[#FAF7F2]' : 'text-[#3D342C]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'bn' ? 'bg-[#1A2E4C] text-[#FAF7F2]' : 'text-[#3D342C]'
              }`}
            >
              বাংলা
            </button>
          </div>
          <p className="text-xs text-[#6B5D52]">
            © {new Date().getFullYear()} {config.cafeName} · Uttara, Dhaka
          </p>
        </div>
      </div>
    </footer>
  );
}
