import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { Search, ArrowRight } from 'lucide-react';
import { db } from '../lib/firebase';
import { DEFAULT_SERVICES } from '../data/defaultServices';
import { ServiceItem } from '../types/domain';
import { useAuth } from '../contexts/AuthContext';
import { categoryLabel, t } from '../lib/i18n';

interface ServiceCatalogProps {
  onSelectService: (service: ServiceItem) => void;
}

const CATEGORIES = [
  'All',
  'Presentations',
  'Academic',
  'Scientific',
  'Visual',
  'Media',
  'Documents',
  'Web',
  'Custom',
];

export function ServiceCatalog({ onSelectService }: ServiceCatalogProps) {
  const { language } = useAuth();
  const isFr = language === 'fr';
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'services'), orderBy('orderIndex', 'asc'), limit(100)),
        );
        if (active && !snap.empty) {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as ServiceItem))
            .filter((s) => s.available);
          if (rows.length > 0) setServices(rows);
        }
      } catch {
        // default catalog used
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filtered = services.filter((s) => {
    if (category !== 'All' && s.category !== category) return false;
    if (!search.trim()) return true;
    const hay = `${s.nameEn} ${s.nameFr || ''} ${s.nameAr || ''} ${s.descriptionAr || ''} ${s.descriptionFr || ''} ${s.category}`.toLowerCase();
    return hay.includes(search.toLowerCase());
  });

  const getName = (s: ServiceItem) => (isFr ? s.nameFr || s.nameEn : s.nameAr || s.nameEn);
  const getDesc = (s: ServiceItem) =>
    isFr ? s.descriptionFr || s.descriptionEn || '' : s.descriptionAr || s.descriptionEn || '';

  const formatPrice = (s: ServiceItem) => {
    if (s.pricingType === 'QUOTATION_ONLY' || s.price == null) return t(language, 'quotationOnly');
    if (s.pricingType === 'STARTING_AT') return `${t(language, 'startingAt')} ${s.price} ${s.currency}`;
    return `${t(language, 'fixedPrice')} ${s.price} ${s.currency}`;
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="mb-10 pb-8 border-b border-[#E4DFD4] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-3">
            <span aria-hidden="true" className="w-6 h-[1px] bg-[#B5924C]" />
            <p className="text-xs font-semibold text-[#8C6A2E]">
              {isFr ? 'Catalogue officiel' : 'الدليل الرسمي للخدمات'}
            </p>
          </div>
          <h1 className="font-display-agency text-3xl md:text-4xl text-[#0B1B33] mb-3">
            {t(language, 'servicesHeading')}
          </h1>
          <p className="text-sm md:text-base text-[#3A4A60] max-w-2xl leading-relaxed">
            {t(language, 'servicesSubheading')}
          </p>
        </div>
        <p className="text-xs text-[#5F6F84] tabular-nums whitespace-nowrap shrink-0">
          {filtered.length} {isFr ? 'service(s)' : 'خدمة'}
        </p>
      </div>

      {/* Responsive Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10">
        <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-xl border border-[#E4DFD4] overflow-x-auto no-scrollbar max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                category === cat
                  ? 'bg-[#0B1B33] text-[#F7F5F0] shadow-xs'
                  : 'text-[#5F6F84] hover:text-[#0B1B33]'
              }`}
            >
              {categoryLabel(language, cat)}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-[#5F6F84] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(language, 'searchServices')}
            className="agency-input w-full ps-10 pe-4 py-2.5 text-sm min-h-[44px]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-60 rounded-2xl bg-[#EFECE5] animate-pulse border border-[#E4DFD4]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 px-6 text-center bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4]">
          <p className="text-sm text-[#3A4A60] mb-5">{t(language, 'noServicesMatch')}</p>
          <button
            onClick={() => {
              setCategory('All');
              setSearch('');
            }}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold border border-[#0B1B33] text-[#0B1B33] hover:bg-[#0B1B33] hover:text-[#F7F5F0] transition-colors cursor-pointer min-h-[44px]"
          >
            {t(language, 'resetFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((svc, idx) => (
            <article
              key={svc.id}
              className="group bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] hover:border-[#B5924C] hover:shadow-md transition-all duration-200 flex flex-col justify-between p-6"
            >
              <div>
                <p className="text-xs text-[#5F6F84] mb-3 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono font-medium text-[#8C6A2E]">
                    {String(svc.orderIndex ?? idx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabel(language, svc.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0B1B33] font-medium">{formatPrice(svc)}</span>
                </p>
                <h2 className="text-lg font-semibold text-[#0B1B33] mb-2.5">{getName(svc)}</h2>
                <p className="text-sm text-[#3A4A60] leading-relaxed mb-5">{getDesc(svc)}</p>
                <div className="space-y-1.5 text-xs text-[#5F6F84] border-t border-[#EFECE5] pt-4">
                  {svc.supportedFormats && (
                    <p>
                      <span className="text-[#0B1B33] font-medium">{t(language, 'formatsLabel')}</span>{' '}
                      <span className="font-mono text-[11px]">{svc.supportedFormats}</span>
                    </p>
                  )}
                  <p>
                    <span className="text-[#0B1B33] font-medium">{t(language, 'timelineLabel')}</span>{' '}
                    {t(language, 'confirmedByQuote')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onSelectService(svc)}
                className="mt-6 w-full py-3 px-4 rounded-lg bg-[#F7F5F0] border border-[#CFC7B8] group-hover:bg-[#0B1B33] group-hover:text-[#F7F5F0] group-hover:border-[#0B1B33] text-xs font-semibold text-[#0B1B33] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
              >
                {t(language, 'requestProject')}
                <ArrowRight
                  className={`w-3.5 h-3.5 text-[#8C6A2E] group-hover:text-[#D4B77A] transition-colors ${
                    !isFr ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
