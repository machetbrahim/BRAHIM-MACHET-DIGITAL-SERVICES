import { useState } from 'react';
import { BookOpen, Bot, CheckCircle2, ClipboardList, Lock, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type GuideScope = 'all' | 'roles' | 'sections' | 'workflow' | 'agents' | 'team' | 'rules';

export function AdminGuidePanel({ teamOnly = false }: { teamOnly?: boolean }) {
  const { language } = useAuth();
  const isFr = language === 'fr';
  const [scope, setScope] = useState<GuideScope>(teamOnly ? 'team' : 'all');

  const tabs: { id: GuideScope; label: string }[] = teamOnly
    ? [
        { id: 'team', label: isFr ? 'Espace équipe' : 'دليل عضو الفريق' },
        { id: 'rules', label: isFr ? 'Sécurité & Qualité' : 'قواعد الجودة والأمان' },
      ]
    : [
        { id: 'all', label: isFr ? 'Vue complète' : 'الدليل الكامل' },
        { id: 'roles', label: isFr ? 'Rôles' : 'الصلاحيات' },
        { id: 'sections', label: isFr ? 'Modules' : 'أقسام اللوحة' },
        { id: 'workflow', label: isFr ? 'Cycle commande' : 'دورة الطلب' },
        { id: 'agents', label: isFr ? 'Agents IA' : 'الوكلاء الداخليون' },
        { id: 'team', label: isFr ? 'Équipe' : 'مساحة الفريق' },
        { id: 'rules', label: isFr ? 'Règles' : 'الأمان والجودة' },
      ];

  const show = (section: GuideScope) => scope === 'all' || scope === section;

  const agents = isFr
    ? [
        { name: 'Agent de Réception (automatique)', role: 'Analyse le brief dès la soumission, produit un résumé interne, estime la complexité et détecte les informations manquantes.' },
        { name: 'Agent Gestion de Projet', role: 'Découpe la commande en plan d’exécution structuré et en tâches ordonnées.' },
        { name: 'Agent Recherche & Docs', role: 'Structure et rédige les recherches académiques, cahiers, traductions et mises en page.' },
        { name: 'Agent Production Visuelle', role: 'Conçoit le plan et l’architecture visuelle des présentations et infographies.' },
        { name: 'Agent Vidéo & Script', role: 'Élabore les scripts et le découpage en scènes pour les vidéos éducatives ou publicitaires.' },
        { name: 'Agent Web & Applications', role: 'Prépare l’architecture des pages HTML5 interactives, simulations et applications web.' },
        { name: 'Agent Contrôle Qualité', role: 'Compare les livrables au cahier des charges client et signale tout manque avant validation humaine.' },
      ]
    : [
        { name: 'وكيل الاستقبال (تلقائي)', role: 'يحلّل وصف الطلب فور إرساله، ويستخرج ملخصاً داخلياً، ودرجة التعقيد، والأسئلة التوضيحية الناقصة.' },
        { name: 'وكيل إدارة المشاريع', role: 'يقسّم الطلب إلى خطة تنفيذ ومهام مرتّبة ومواعيد مرحلية.' },
        { name: 'وكيل البحث والمستندات', role: 'يصيغ وينظّم الأبحاث الأكاديمية، الكراسات، الترجمة، وتنسيق المستندات.' },
        { name: 'وكيل الإنتاج البصري', role: 'يعدّ تصورات وهيكلة العروض التقديمية والإنفوجرافيك والتصاميم البصرية.' },
        { name: 'وكيل الفيديو والسيناريو', role: 'يكتب السيناريوهات ويقسّم المشاهد للفيديوهات التعليمية والإعلانية.' },
        { name: 'وكيل الويب والتطبيقات', role: 'يصمّم هيكل صفحات HTML5 التفاعلية وتطبيقات الويب والمحاكاة العلمية.' },
        { name: 'وكيل مراقبة الجودة', role: 'يفحص المخرجات مقارنة بمتطلبات العميل ويرصد أي نواقص قبل الاعتماد البشري.' },
      ];

  const modules = isFr
    ? [
        { num: '01', title: 'Commandes du jour', desc: 'Vue par défaut : nouvelles demandes du jour, actions requises, alertes urgentes, production en cours et livraisons terminées.' },
        { num: '02', title: 'Toutes les commandes', desc: 'Archive complète recherchable par numéro, client ou service. Cliquez une ligne pour ouvrir le panneau de gestion.' },
        { num: '03', title: 'Paiements & Reçus', desc: 'Vérification manuelle des reçus CCP et références PayPal avant toute confirmation ou refus.' },
        { num: '04', title: 'Analytique financière', desc: 'Données réelles uniquement : seuls les paiements confirmés comptent comme revenus. Permet aussi de saisir les dépenses.' },
        { num: '05', title: 'Gestion du catalogue', desc: 'Initialiser les 19 services par défaut, ajouter, modifier, désactiver ou tarifer les prestations.' },
        { num: '06', title: 'Équipe & Accès', desc: 'Ajouter les collaborateurs et gérer la liste blanche des administrateurs autorisés.' },
        { num: '07', title: 'Journaux IA & Audit', desc: 'Historique de toutes les exécutions des agents IA et des actions administratives sensibles.' },
        { num: '08', title: 'Paramètres fondateur', desc: 'Instructions CCP, texte du filigrane, fuseau horaire (Africa/Algiers), e-mail de support et état réel des intégrations.' },
      ]
    : [
        { num: '01', title: 'طلبات اليوم (الافتراضية)', desc: 'ملخص فوري للطلبات الواردة اليوم، والتي تتطلب إجراءً، والتنبيهات العاجلة، وقيد التنفيذ، والمنجزة اليوم.' },
        { num: '02', title: 'جميع الطلبات', desc: 'أرشيف كامل قابل للبحث برقم الطلب أو العميل أو الخدمة. انقر أي صف لفتح لوحة تفاصيل الطلب الجانبية.' },
        { num: '03', title: 'المدفوعات والإيصالات', desc: 'مراجعة إيصالات CCP ومراجع PayPal يدوياً قبل تأكيد الاستلام أو الرفض.' },
        { num: '04', title: 'التحليلات المالية', desc: 'أرقام فعلية فقط؛ لا يُحتسب كإيراد إلا ما تم تأكيد دفعه يدوياً، مع نموذج تسجيل المصاريف والتكاليف.' },
        { num: '05', title: 'إدارة الخدمات', desc: 'تهيئة الخدمات الـ 19 الافتراضية، إضافة خدمات جديدة، تعديل التسعير أو تعطيل أي خدمة.' },
        { num: '06', title: 'الفريق والصلاحيات', desc: 'إضافة أعضاء الفريق وإدارة قائمة المديرين المخوّلين (Admin Allowlist).' },
        { num: '07', title: 'سجلات الذكاء الاصطناعي والتدقيق', desc: 'تتبّع جميع عمليات تشغيل الوكلاء وسجل الإجراءات الإدارية والأمنية.' },
        { num: '08', title: 'إعدادات المؤسس', desc: 'ضبط تعليمات CCP، نص العلامة المائية، المنطقة الزمنية (Africa/Algiers)، بريد الدعم، وحالة الربط الخارجي.' },
      ];

  const workflow = isFr
    ? [
        { step: '01', title: 'Réception & analyse initiale', desc: 'L’agent de réception génère un résumé et repère les manques. Si des détails manquent, la commande passe en attente d’informations.' },
        { step: '02', title: 'Préparation du devis', desc: 'Générez un brouillon IA ou saisissez le montant, la devise, le périmètre et le délai convenu, puis envoyez le devis au client.' },
        { step: '03', title: 'Acceptation & soumission du paiement', desc: 'Une fois le devis accepté, le client soumet son reçu CCP (image/PDF) ou sa référence PayPal.' },
        { step: '04', title: 'Vérification manuelle des fonds', desc: 'Contrôlez le compte bancaire/CCP ou PayPal, puis cliquez Confirmer uniquement si les fonds sont réellement reçus.' },
        { step: '05', title: 'Production & répartition des tâches', desc: 'Créez les tâches internes, assignez-les aux agents IA ou membres d’équipe et exécutez les agents pertinents.' },
        { step: '06', title: 'Contrôle qualité & aperçu filigrané', desc: 'Vérifiez l’achèvement à 100% des tâches. Limite stricte : 2 aperçus filigranés maximum avant solde final.' },
        { step: '07', title: 'Validation fondateur & livraison', desc: 'Après validation du fondateur et paiement confirmé, libérez les fichiers finaux via liens signés temporaires (ou archive ZIP).' },
      ]
    : [
        { step: '01', title: 'الاستلام والتحليل الأولي', desc: 'ينشئ وكيل الاستقبال ملخصاً داخلياً ويرصد المعلومات الناقصة؛ وعند نقص بيانات مهمة ينتقل الطلب لحالة «بانتظار معلومات إضافية».' },
        { step: '02', title: 'إعداد عرض السعر (Quotation)', desc: 'أنشئ مسودة بمساعدة الذكاء الاصطناعي أو اكتب يدوياً النطاق والمبلغ والعملة وشروط الدفع والموعد، ثم أرسلها للعميل.' },
        { step: '03', title: 'قبول العميل ورفع الإيصال', desc: 'بعد موافقة العميل على عرض السعر يرفع صورة/PDF لإيصال CCP أو مرجع عملية PayPal.' },
        { step: '04', title: 'التحقق اليدوي من الدفع', desc: 'تأكد فعلياً من وصول المبلغ في الحساب، ثم اضغط «تأكيد الدفع» أو «رفض» مع توثيق السبب.' },
        { step: '05', title: 'الإنتاج وتوزيع المهام', desc: 'أنشئ المهام داخل الطلب وأسندها لوكيل ذكاء اصطناعي أو لعضو فريق، وشغّل الوكيل المناسب حسب الخدمة.' },
        { step: '06', title: 'مراقبة الجودة والمعاينة المحمية', desc: 'تأكد من اكتمال المهام بنسبة 100%. يُسمح برفع معاينتين كحد أقصى (2 / 2) محميتين بعلامة مائية.' },
        { step: '07', title: 'اعتماد المؤسس والتسليم النهائي', desc: 'بعد اعتماد المؤسس وتأكيد الدفع بالكامل، تُحرَّر الملفات النهائية للعميل عبر روابط موقّعة ومؤقتة (أو ملف ZIP).' },
      ];

  const rules = isFr
    ? [
        'Ne jamais confirmer un paiement CCP ou PayPal sans vérification réelle des fonds.',
        'Ne jamais divulguer aux clients l’identité des agents IA, des collaborateurs ou des fichiers internes.',
        'Ne jamais livrer de fichiers finaux vers un e-mail non vérifié ou sans approbation du fondateur.',
        'Respecter strictement la limite de 2 aperçus filigranés maximum par commande.',
        'Ne jamais inventer de prix, de délais ou de faux statuts d’envoi d’e-mail ou Google Drive.',
        'Principe directeur : l’IA produit la base, l’humain contrôle la qualité et valide la livraison.',
      ]
    : [
        'يُمنع تأكيد أي دفع عبر CCP أو PayPal قبل التحقق الفعلي من وصول المبلغ في الحساب.',
        'يُمنع كشف أسماء الوكلاء الداخليين أو أعضاء الفريق أو الملفات الخاصة للعملاء تحت أي ظرف.',
        'يُمنع تسليم الملفات النهائية لبريد إلكتروني غير موثّق أو قبل اعتماد المؤسس الصريح.',
        'الالتزام التام بحد المعاينات: معاينتان كحد أقصى (2 / 2) وبعلامة مائية قبل السداد النهائي.',
        'يُمنع اختراع أسعار أو آجال أو افتراض نجاح إرسال بريد/Drive قبل فحص حالة التكامل في الإعدادات.',
        'القاعدة الذهبية: الذكاء الاصطناعي ينجز المسودة الأولى، والإنسان يضبط الجودة ويعتمد التسليم.',
      ];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="navy-brand-surface rounded-2xl p-6 sm:p-8 border border-[#B5924C]/30 text-[#F7F5F0]">
        <div className="flex items-center gap-2.5 text-xs font-medium text-[#D4B77A] mb-2">
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>{isFr ? 'Documentation interne · Confidentiel' : 'دليل تشغيلي داخلي · سري للإدارة والفريق'}</span>
        </div>
        <h2 className="font-display-agency text-2xl sm:text-3xl text-white mb-2">
          {teamOnly
            ? isFr
              ? 'Guide d’utilisation — Espace Équipe'
              : 'دليل العمل — مساحة الفريق'
            : isFr
              ? 'Guide d’exploitation — Administrateurs & Agents'
              : 'دليل استخدام المنصة — المديرون والوكلاء'}
        </h2>
        <p className="text-sm text-[#CFD8E5] max-w-2xl leading-relaxed">
          {isFr
            ? 'Référence opérationnelle interne pour traiter les commandes, superviser les agents IA et appliquer les contrôles qualité et sécurité.'
            : 'مرجع عملي دائم لإدارة الطلبات، تشغيل وكلاء الذكاء الاصطناعي الداخليين، وتطبيق معايير مراقبة الجودة والأمان.'}
        </p>
      </div>

      {/* Interactive Scope Filter */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-xl border border-[#E4DFD4] overflow-x-auto no-scrollbar max-w-full w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setScope(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              scope === tab.id
                ? 'bg-[#0B1B33] text-[#F7F5F0] shadow-xs'
                : 'text-[#5F6F84] hover:text-[#0B1B33]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Roles */}
      {!teamOnly && show('roles') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <Users className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? '1. Rôles et séparation des accès' : '1. الأدوار وفصل الصلاحيات'}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(isFr
              ? [
                  { title: 'Fondateur', desc: 'Accès intégral : validation des paiements, approbation finale des aperçus et livrables, paramètres et liste blanche admin.' },
                  { title: 'Administrateurs autorisés', desc: 'Pilotage des commandes du jour, exécution des agents IA, préparation des devis et suivi des tâches selon délégation.' },
                  { title: 'Membres d’équipe', desc: 'Accès limité à l’Espace Équipe : consultation de leurs tâches assignées, saisie de la référence livrable et mise à jour du statut.' },
                ]
              : [
                  { title: 'المؤسس', desc: 'صلاحية كاملة: تأكيد أو رفض المدفوعات، الاعتماد النهائي للمعاينات والملفات، ضبط الإعدادات، وإدارة قائمة المديرين.' },
                  { title: 'المديرون المصرّح لهم', desc: 'متابعة طلبات اليوم، تشغيل وكلاء الذكاء الاصطناعي، إعداد عروض الأسعار، وإدارة المهام وفق الصلاحيات الممنوحة.' },
                  { title: 'أعضاء الفريق', desc: 'وصول محصور في مساحة الفريق فقط: عرض المهام المُسندة إليهم، إدخال مرجع ملف الإنجاز، وتحديث حالة المهمة.' },
                ]
            ).map((r) => (
              <div key={r.title} className="bg-white rounded-2xl border border-[#E4DFD4] p-5">
                <h4 className="text-sm font-semibold text-[#0B1B33] mb-2">{r.title}</h4>
                <p className="text-xs text-[#3A4A60] leading-relaxed">{r.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Admin Modules */}
      {!teamOnly && show('sections') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <ClipboardList className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? '2. Modules de la Console d’administration' : '2. أقسام لوحة الإدارة الـ 8'}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {modules.map((m) => (
              <div key={m.num} className="bg-white rounded-xl border border-[#E4DFD4] p-5">
                <p className="font-mono text-xs font-medium text-[#8C6A2E] tabular-nums mb-1.5">{m.num}</p>
                <h4 className="text-sm font-semibold text-[#0B1B33] mb-1.5">{m.title}</h4>
                <p className="text-xs text-[#3A4A60] leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Order Lifecycle */}
      {!teamOnly && show('workflow') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <CheckCircle2 className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? '3. Cycle de traitement d’une commande' : '3. دورة معالجة الطلب خطوة بخطوة'}
            </h3>
          </div>
          <div className="bg-white rounded-2xl border border-[#E4DFD4] divide-y divide-[#EFECE5] overflow-hidden">
            {workflow.map((w) => (
              <div key={w.step} className="p-4 sm:p-5 flex items-start gap-4">
                <span className="w-8 h-8 rounded-lg bg-[#0B1B33] text-[#D4B77A] font-mono text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                  {w.step}
                </span>
                <div>
                  <h4 className="text-sm font-semibold text-[#0B1B33] mb-1">{w.title}</h4>
                  <p className="text-xs text-[#3A4A60] leading-relaxed">{w.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Agents */}
      {!teamOnly && show('agents') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <Bot className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? '4. Agents IA de production internes' : '4. وكلاء الذكاء الاصطناعي الداخليون ومهامهم'}
            </h3>
          </div>
          <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-[#5F6F84]">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold whitespace-nowrap">
                    {isFr ? 'Agent interne' : 'الوكيل الداخلي'}
                  </th>
                  <th className="text-start py-3.5 px-4 font-semibold">
                    {isFr ? 'Responsabilité principale' : 'المهمة الأساسية'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {agents.map((a) => (
                  <tr key={a.name} className="hover:bg-[#F7F5F0]/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#0B1B33] whitespace-nowrap">{a.name}</td>
                    <td className="py-3.5 px-4 text-[#3A4A60] leading-relaxed">{a.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Team Workspace Instructions */}
      {show('team') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <ShieldCheck className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? 'Guide de l’Espace Équipe' : 'دليل استخدام مساحة الفريق'}
            </h3>
          </div>
          <div className="bg-white rounded-2xl border border-[#E4DFD4] p-5 sm:p-6">
            <ol className="space-y-3 text-xs sm:text-sm text-[#3A4A60] leading-relaxed list-decimal ps-5">
              {isFr ? (
                <>
                  <li>Connectez-vous avec le compte autorisé enregistré dans « Équipe & Accès ».</li>
                  <li>Ouvrez l’onglet « Espace équipe » pour consulter uniquement vos tâches assignées.</li>
                  <li>Saisissez obligatoirement la référence du livrable / preuve dans le champ dédié avant de clôturer une tâche.</li>
                  <li>Mettez à jour l’avancement dans l’ordre : Acceptée → En cours → En attente de revue → Terminée (ou Bloquée si obstacle).</li>
                </>
              ) : (
                <>
                  <li>سجّل الدخول بحسابك المضاف مسبقاً في قسم «الفريق والصلاحيات».</li>
                  <li>افتح تبويب «مساحة الفريق» لمشاهدة المهام المُسندة إليك فقط.</li>
                  <li>أدخل مرجع ملف الإنجاز / الدليل في الحقل المخصص لكل مهمة (إجباري قبل تعيين المهمة كمكتملة).</li>
                  <li>حدّث الحالة بالترتيب: مقبولة ← قيد التنفيذ ← بانتظار المراجعة ← مكتملة (أو متوقفة عند وجود عائق).</li>
                </>
              )}
            </ol>
          </div>
        </section>
      )}

      {/* Mandatory Security & Quality Rules */}
      {show('rules') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#0B1B33]">
            <Lock className="w-4 h-4 text-[#8C6A2E]" />
            <h3 className="text-base font-semibold">
              {isFr ? 'Règles impératives de sécurité et de qualité' : 'قواعد الأمان ومراقبة الجودة الإلزامية'}
            </h3>
          </div>
          <div className="bg-[#FAF4E6] rounded-2xl border border-[#D4B77A] p-5 sm:p-6">
            <ul className="space-y-2.5 text-xs sm:text-sm text-[#0B1B33] leading-relaxed list-disc ps-5">
              {rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
