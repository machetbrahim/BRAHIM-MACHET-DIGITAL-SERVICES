import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AppRoute } from './Header';

interface ClientGuideSectionProps {
  onNavigate: (route: AppRoute) => void;
}

export function ClientGuideSection({ onNavigate }: ClientGuideSectionProps) {
  const { language } = useAuth();
  const isFr = language === 'fr';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const steps = isFr
    ? [
        {
          num: '01',
          title: 'Créez votre compte et vérifiez votre e-mail',
          desc: 'Connectez-vous via Google puis complétez votre profil (nom, prénom, pays). L’e-mail vérifié sert à recevoir vos devis et vos fichiers finaux.',
        },
        {
          num: '02',
          title: 'Choisissez un service et décrivez votre besoin',
          desc: 'Parcourez le catalogue officiel, expliquez votre projet avec précision, joignez vos fichiers de référence ou enregistrez une note vocale.',
        },
        {
          num: '03',
          title: 'Recevez et validez le devis officiel',
          desc: 'Chaque demande est étudiée avant tarification. Vous recevez un devis clair précisant le prix, le contenu livré et le délai, que vous pouvez accepter ou refuser.',
        },
        {
          num: '04',
          title: 'Effectuez le paiement et envoyez le reçu',
          desc: 'Après acceptation du devis, payez par CCP ou PayPal et joignez le reçu ou la référence de transaction depuis votre tableau de bord pour vérification.',
        },
        {
          num: '05',
          title: 'Consultez l’aperçu et téléchargez vos fichiers',
          desc: 'Un aperçu protégé par filigrane (2 aperçus max.) est partagé pour validation. Une fois finalisé et confirmé, téléchargez vos fichiers définitifs en toute sécurité.',
        },
      ]
    : [
        {
          num: '01',
          title: 'إنشاء الحساب وتوثيق البريد الإلكتروني',
          desc: 'سجّل الدخول عبر حساب Google وأكمل بياناتك الأساسية (الاسم، اللقب، الدولة). يُستخدم بريدك الموثّق لاستلام عروض الأسعار والملفات النهائية.',
        },
        {
          num: '02',
          title: 'اختيار الخدمة وإرسال تفاصيل الطلب',
          desc: 'تصفّح دليل الخدمات واختر الخدمة المناسبة، ثم اكتب وصف مشروعك وأرفق الملفات المرجعية أو سجّل ملاحظة صوتية مباشرة من المتصفح.',
        },
        {
          num: '03',
          title: 'استلام عرض السعر والموافقة عليه',
          desc: 'نراجع طلبك بعناية ونرسل لك عرض سعر رسمياً يوضّح التكلفة، والمخرجات، والموعد المقترح لتوافق عليه أو ترفضه بكل شفافية.',
        },
        {
          num: '04',
          title: 'الدفع الآمن وإرفاق الإيصال',
          desc: 'بعد قبول عرض السعر، يمكنك الدفع عبر CCP أو PayPal ورفع صورة الإيصال أو رقم المرجع من لوحة العميل للتحقق البشري وتأكيد الدفع.',
        },
        {
          num: '05',
          title: 'مراجعة المعاينة وتحميل الملفات النهائية',
          desc: 'تستلم معاينة محمية بعلامة مائية (حتى معاينتين كحد أقصى) للمراجعة، وبعد تأكيد الدفع والاعتماد النهائي تتوفر ملفاتك للتحميل الآمن من لوحتك.',
        },
      ];

  const faqs = isFr
    ? [
        {
          q: 'Pourquoi la vérification de l’e-mail est-elle obligatoire ?',
          a: 'Votre adresse e-mail vérifiée garantit que vos devis, notifications et liens de téléchargement finaux ne soient remis qu’à vous.',
        },
        {
          q: 'Comment sont fixés les prix et les délais ?',
          a: 'Aucun prix ni délai n’est estimé au hasard. Chaque projet reçoit un devis officiel adapté à son volume, à sa complexité et aux formats souhaités.',
        },
        {
          q: 'Quand mon paiement CCP ou PayPal est-il confirmé ?',
          a: 'Chaque reçu ou référence de transaction est vérifié manuellement avant confirmation afin de protéger vos commandes.',
        },
        {
          q: 'Quelle est la différence entre l’aperçu et la livraison finale ?',
          a: 'L’aperçu comporte un filigrane de protection (2 versions maximum) pour contrôler la conformité. Les fichiers complets sans filigrane sont débloqués après validation finale et confirmation du paiement.',
        },
      ]
    : [
        {
          q: 'لماذا يُشترط توثيق البريد الإلكتروني؟',
          a: 'يضمن البريد الموثّق وصول عروض الأسعار والإشعارات وروابط تحميل الملفات النهائية إلى صاحب الطلب حصرياً وبأمان.',
        },
        {
          q: 'كيف يتم تحديد السعر وموعد التسليم؟',
          a: 'لا تُحدد أسعار أو آجال عشوائية؛ بل يُدرس كل طلب وفق حجمه ومتطلباته وصيغ التسليم المطلوبة، ثم يُرسل عرض سعر رسمي واضح قبل البدء.',
        },
        {
          q: 'متى يتم تأكيد دفعي عبر CCP أو PayPal؟',
          a: 'يتم فحص كل إيصال أو مرجع تحويل يدوياً بعد وصول المبلغ الفعلي، ويصلك إشعار مباشر في لوحتك فور تأكيد الدفع.',
        },
        {
          q: 'ما الفرق بين المعاينة والملفات النهائية؟',
          a: 'المعاينة تكون محمية بعلامة مائية (معاينتان كحد أقصى) لتأكيد مطابقة العمل لطلبك، أما الملفات الكاملة الجاهزة للاستخدام فتُفتح للتحميل بعد تأكيد الدفع والاعتماد النهائي.',
        },
      ];

  return (
    <section
      id="client-guide"
      className="bg-[#FFFFFF] border-y border-[#E4DFD4] scroll-mt-16"
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12 lg:mb-14">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span aria-hidden="true" className="w-6 h-[1px] bg-[#B5924C]" />
              <p className="text-xs font-semibold text-[#8C6A2E]">
                {isFr ? 'Guide client' : 'دليل الزبون'}
              </p>
            </div>
            <h2 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] mb-2">
              {isFr ? 'Comment commander en 5 étapes simples' : 'كيف تستخدم الموقع وتطلب خدمتك في 5 خطوات'}
            </h2>
            <p className="text-sm text-[#3A4A60] max-w-2xl leading-relaxed">
              {isFr
                ? 'Un parcours clair et sécurisé, de votre première demande jusqu’au téléchargement de vos fichiers finaux.'
                : 'مسار واضح وآمن يضمن لك متابعة طلبك خطوة بخطوة حتى استلام ملفاتك النهائية بجودة مضمونة.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('request')}
            className="agency-btn-primary self-start md:self-auto inline-flex items-center gap-2 px-6 py-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
          >
            {isFr ? 'Déposer une demande' : 'ابدأ طلبك الآن'}
            <ArrowRight className={`w-4 h-4 text-[#D4B77A] ${!isFr ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* 5-Step Responsive Guide Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-5 mb-14">
          {steps.map((s) => (
            <div
              key={s.num}
              className="p-5 rounded-2xl bg-[#F7F5F0] border border-[#E4DFD4] hover:border-[#B5924C] transition-colors flex flex-col"
            >
              <span className="font-mono text-xs font-semibold text-[#8C6A2E] tabular-nums mb-3">
                {s.num}
              </span>
              <h3 className="text-sm font-semibold text-[#0B1B33] mb-2 leading-snug">
                {s.title}
              </h3>
              <p className="text-xs text-[#3A4A60] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>

        {/* Concise Client FAQ */}
        <div className="max-w-3xl">
          <h3 className="text-base font-semibold text-[#0B1B33] mb-4">
            {isFr ? 'Questions fréquentes' : 'أسئلة شائعة للزبائن'}
          </h3>
          <div className="rounded-2xl border border-[#E4DFD4] divide-y divide-[#EFECE5] overflow-hidden bg-[#FFFFFF]">
            {faqs.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="w-full px-5 py-4 text-start flex items-center justify-between gap-4 hover:bg-[#F7F5F0]/70 transition-colors cursor-pointer min-h-[52px]"
                  >
                    <span className="text-sm font-medium text-[#0B1B33]">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8C6A2E] shrink-0 transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#3A4A60] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
