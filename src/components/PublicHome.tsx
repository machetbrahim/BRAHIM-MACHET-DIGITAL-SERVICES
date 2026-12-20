import { ArrowRight, Clock, FileEdit, Layers, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { t } from '../lib/i18n';
import { AppRoute } from './Header';
import { ClientGuideSection } from './ClientGuideSection';
import { Language } from '../types/domain';

interface PublicHomeProps {
  onNavigate: (route: AppRoute, serviceId?: string) => void;
}

const SHOWCASE_CARDS = [
  {
    id: 'srv-powerpoint',
    index: '01',
    titleFr: 'Présentations exécutives et académiques',
    titleAr: 'عروض تقديمية تنفيذية وأكاديمية',
    metaFr: 'PPTX · PDF · Architecture visuelle',
    metaAr: 'PPTX · PDF · تصميم بصري احترافي',
    image: '/src/assets/images/service_presentations_1797714657326.jpg',
    span: 'md:col-span-2',
  },
  {
    id: 'srv-academic-research',
    index: '02',
    titleFr: 'Recherche, cahiers et traduction',
    titleAr: 'أبحاث أكاديمية، كراسات وترجمة',
    metaFr: 'DOCX · PDF · AR / FR',
    metaAr: 'DOCX · PDF · عربي / فرنسي',
    image: '/src/assets/images/service_research_docs_1797714657699.jpg',
    span: 'md:col-span-1',
  },
  {
    id: 'srv-scientific-simulations',
    index: '03',
    titleFr: 'Simulations et exercices scientifiques',
    titleAr: 'محاكاة وتمارين علمية تفاعلية',
    metaFr: 'Physique · Chimie · Mathématiques',
    metaAr: 'فيزياء · كيمياء · رياضيات',
    image: '/src/assets/images/service_scientific_sim_1797714658662.jpg',
    span: 'md:col-span-1',
  },
  {
    id: 'srv-website-development',
    index: '04',
    titleFr: 'Applications web et HTML5 interactif',
    titleAr: 'تطبيقات الويب وصفحات HTML5 التفاعلية',
    metaFr: 'Applications éducatives · Portails web',
    metaAr: 'تطبيقات تعليمية · بوابات إلكترونية',
    image: '/src/assets/images/service_web_apps_1797714658835.jpg',
    span: 'md:col-span-2',
  },
];

export function PublicHome({ onNavigate }: PublicHomeProps) {
  const { language, setLanguage } = useAuth();
  const isFr = language === 'fr';

  return (
    <div className="bg-[#F7F5F0] text-[#0B1B33]">
      {/* Hero Section: Deep Navy & Warm Gold Authority */}
      <section className="navy-brand-surface text-[#F7F5F0] overflow-hidden">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <span aria-hidden="true" className="w-8 h-[1px] bg-[#D4B77A]" />
                  <p className="text-xs font-medium text-[#D4B77A]">
                    {t(language, 'brandFull')}
                  </p>
                </div>

                <h1 className="font-display-agency text-[clamp(2rem,3.8vw,3.4rem)] leading-[1.2] text-[#FFFFFF] mb-6">
                  {t(language, 'heroTitle')}
                </h1>

                <p className="text-base md:text-lg text-[#CFD8E5] leading-relaxed max-w-xl mb-10">
                  {t(language, 'heroSubtitle')}
                </p>

                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  <button
                    onClick={() => onNavigate('request')}
                    className="agency-btn-gold inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    {t(language, 'heroCta')}
                    <ArrowRight className={`w-4 h-4 ${!isFr ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    onClick={() => onNavigate('services')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#F7F5F0] border-b border-[#D4B77A]/60 hover:border-[#D4B77A] pb-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    {t(language, 'heroSecondary')}
                  </button>
                </div>
              </div>

              <div className="pt-10 mt-10 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#B9C6D8]">
                <span>{t(language, 'corePrinciple')}</span>
                <span aria-hidden="true" className="text-[#D4B77A]">·</span>
                <span>{isFr ? 'Arabe · Français' : 'العربية · الفرنسية'}</span>
                <span aria-hidden="true" className="text-[#D4B77A]">·</span>
                <span>{isFr ? 'Paiement CCP & PayPal' : 'الدفع عبر CCP و PayPal'}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[280px] sm:min-h-[360px] lg:min-h-[460px] rounded-2xl overflow-hidden bg-[#142A4A] border border-[#D4B77A]/25 shadow-2xl relative">
                <img
                  src="/src/assets/images/hero_agency_studio_1797714657766.jpg"
                  alt={t(language, 'brandFull')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B1B33]/65 via-transparent to-transparent pointer-events-none"
                />
                <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 flex items-center justify-between gap-4 text-xs text-[#F7F5F0]">
                  <span className="font-medium drop-shadow-sm">
                    {isFr ? 'Production encadrée · Contrôle qualité humain' : 'إنتاج منضبط · مراقبة جودة بشرية'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operating Principle Section */}
      <section className="bg-[#FFFFFF] border-b border-[#E4DFD4]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12 lg:mb-14">
            <div>
              <p className="text-xs font-semibold text-[#8C6A2E] mb-2">
                {isFr ? 'Méthode de travail' : 'منهجية العمل'}
              </p>
              <h2 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33]">
                {t(language, 'pillarTitle')}
              </h2>
            </div>
            <p className="text-sm text-[#5F6F84] max-w-md leading-relaxed">
              {t(language, 'pillarNote')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {[
              {
                num: '01',
                title: t(language, 'pillar1Title'),
                desc: t(language, 'pillar1Desc'),
                Icon: Sparkles,
              },
              {
                num: '02',
                title: t(language, 'pillar2Title'),
                desc: t(language, 'pillar2Desc'),
                Icon: ShieldCheck,
              },
              {
                num: '03',
                title: t(language, 'pillar3Title'),
                desc: t(language, 'pillar3Desc'),
                Icon: Layers,
              },
            ].map(({ num, title, desc, Icon }) => (
              <div
                key={num}
                className="p-6 lg:p-8 rounded-xl bg-[#F7F5F0] border border-[#E4DFD4] hover:border-[#B5924C] transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-xs font-medium text-[#8C6A2E] tabular-nums">
                      {num}
                    </span>
                    <span className="w-9 h-9 rounded-lg bg-[#0B1B33] text-[#D4B77A] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-[#0B1B33] mb-2.5">
                    {title}
                  </h3>
                  <p className="text-sm text-[#3A4A60] leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Important Order Processing Notes */}
      <section className="bg-[#FAF4E6] border-b border-[#E4D5B1]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#8C6A2E] mb-1.5">
                {isFr ? 'Informations importantes' : 'ملاحظات هامة للعملاء'}
              </p>
              <h2 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33]">
                {isFr
                  ? 'Traitement des commandes et livraison par e-mail'
                  : 'آلية معالجة الطلبات وتسليم الملفات'}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#5F6F84] max-w-md leading-relaxed">
              {isFr
                ? 'Pour garantir la qualité et l’équité envers chaque client, veuillez prendre connaissance de ces règles avant de soumettre votre demande.'
                : 'لضمان العدالة وأعلى مستوى من الجودة لكل عميل، يُرجى الاطلاع على هذه الملاحظات قبل تقديم طلبك.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                Icon: Clock,
                title: isFr ? 'Traitement par ordre d’arrivée' : 'المعالجة أول بأول حسب الوصول',
                desc: isFr
                  ? 'Toutes les demandes sont étudiées et traitées strictement selon leur ordre de réception (premier arrivé, premier servi).'
                  : 'تتم معالجة جميع الطلبات حسب ترتيب وصولها أول بأول، لضمان العدالة وتنظيم مواعيد التنفيذ بدقة.',
              },
              {
                Icon: Mail,
                title: isFr ? 'Réponse et fichiers par e-mail' : 'الرد والملفات عبر البريد الإلكتروني',
                desc: isFr
                  ? 'Nous vous répondons directement par e-mail avec les fichiers personnalisés correspondant exactement à votre demande.'
                  : 'يكون الرد والتسليم عبر البريد الإلكتروني الموثّق، مرفقًا بالملفات المخصصة حسب تفاصيل طلبك.',
              },
              {
                Icon: FileEdit,
                title: isFr ? 'Fichiers modifiables et révision soignée' : 'ملفات قابلة للتعديل ومراجعة دقيقة',
                desc: isFr
                  ? 'Les fichiers doivent être relus avec attention et restent modifiables. Leur contrôle approfondi peut nécessiter un temps supplémentaire.'
                  : 'يجب مراجعة الملفات جيدًا وهي قابلة للتعديل حسب الحاجة، وقد تتطلب المراجعة الدقيقة وقتًا إضافيًا لضمان الجودة.',
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-[#E4D5B1] p-6 shadow-xs flex flex-col gap-3"
              >
                <span className="w-10 h-10 rounded-xl bg-[#0B1B33] text-[#D4B77A] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="text-base font-semibold text-[#0B1B33]">{title}</h3>
                <p className="text-sm text-[#3A4A60] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Asymmetric Showcase Grid */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12">
          <div>
            <p className="text-xs font-semibold text-[#8C6A2E] mb-2">
              {isFr ? 'Domaines d’expertise' : 'مجالات التخصص'}
            </p>
            <h2 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] mb-2">
              {t(language, 'servicesHeading')}
            </h2>
            <p className="text-sm text-[#3A4A60] max-w-xl leading-relaxed">
              {t(language, 'servicesSubheading')}
            </p>
          </div>
          <button
            onClick={() => onNavigate('services')}
            className="inline-flex items-center gap-2 self-start md:self-auto px-5 py-2.5 rounded-lg border border-[#0B1B33]/20 hover:border-[#0B1B33] text-sm font-medium text-[#0B1B33] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
          >
            {t(language, 'heroSecondary')}
            <ArrowRight className={`w-4 h-4 text-[#8C6A2E] ${!isFr ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SHOWCASE_CARDS.map((card) => {
            const title = isFr ? card.titleFr : card.titleAr;
            const meta = isFr ? card.metaFr : card.metaAr;
            return (
              <button
                key={card.id}
                onClick={() => onNavigate('request', card.id)}
                className={`${card.span} group text-start bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] hover:border-[#B5924C] hover:shadow-lg transition-all duration-200 overflow-hidden cursor-pointer flex flex-col`}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0B1B33] relative">
                  <img
                    src={card.image}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0B1B33]/55 via-transparent to-transparent opacity-80 group-hover:opacity-90 transition-opacity"
                  />
                  <span className="absolute top-4 start-4 font-mono text-xs font-medium text-[#F7F5F0] bg-[#0B1B33]/80 backdrop-blur-sm px-2.5 py-1 rounded-md border border-[#D4B77A]/35 tabular-nums">
                    {card.index}
                  </span>
                </div>
                <div className="p-6 flex items-end justify-between gap-4 flex-1">
                  <div>
                    <p className="text-xs text-[#5F6F84] mb-1.5">{meta}</p>
                    <h3 className="text-base sm:text-lg font-semibold text-[#0B1B33] group-hover:text-[#142A4A]">
                      {title}
                    </h3>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#F7F5F0] group-hover:bg-[#0B1B33] text-[#8C6A2E] group-hover:text-[#D4B77A] flex items-center justify-center shrink-0 transition-colors">
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        !isFr
                          ? 'rotate-180 group-hover:-translate-x-0.5'
                          : 'group-hover:translate-x-0.5'
                      }`}
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Client Usage Guide (Public, Strictly Client-Facing) */}
      <ClientGuideSection onNavigate={onNavigate} />

      {/* Policy & Governance Strip */}
      <section className="navy-brand-surface text-[#F7F5F0] border-t border-[#B5924C]/30">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {[
              {
                kicker: t(language, 'policy1Kicker'),
                title: t(language, 'policy1Title'),
                desc: t(language, 'policy1Desc'),
              },
              {
                kicker: t(language, 'policy2Kicker'),
                title: t(language, 'policy2Title'),
                desc: t(language, 'policy2Desc'),
              },
              {
                kicker: t(language, 'policy3Kicker'),
                title: t(language, 'policy3Title'),
                desc: t(language, 'policy3Desc'),
              },
            ].map((p) => (
              <div key={p.kicker} className="pt-5 border-t border-[#D4B77A]/40">
                <p className="text-xs font-medium text-[#D4B77A] mb-2">{p.kicker}</p>
                <h3 className="font-display-agency text-xl text-[#FFFFFF] mb-2.5">{p.title}</h3>
                <p className="text-sm text-[#CFD8E5] leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer in Brand Navy */}
      <footer className="bg-[#071224] text-[#CFD8E5] border-t border-white/10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display-agency text-lg text-[#D4B77A] mb-1">
              {t(language, 'brandFull')}
            </p>
            <p className="text-xs text-[#9FB0C6] max-w-md leading-relaxed">
              {t(language, 'footerNotice')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <button
              onClick={() => onNavigate('services')}
              className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {t(language, 'navServices')}
            </button>
            <button
              onClick={() => onNavigate('request')}
              className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {t(language, 'navRequest')}
            </button>
            <a
              href="#client-guide"
              className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {isFr ? 'Guide client' : 'دليل الزبون'}
            </a>
            <button
              onClick={() => onNavigate('client-support')}
              className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              {t(language, 'navSupport')}
            </button>
            <span aria-hidden="true" className="text-white/20">|</span>
            <div className="flex items-center gap-3">
              {(
                [
                  ['ar', 'العربية'],
                  ['fr', 'Français'],
                ] as [Language, string][]
              ).map(([code, label]) => (
                <button
                  key={code}
                  onClick={() => setLanguage(code)}
                  className={`cursor-pointer transition-colors ${
                    language === code
                      ? 'text-[#D4B77A] font-semibold'
                      : 'text-[#9FB0C6] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
