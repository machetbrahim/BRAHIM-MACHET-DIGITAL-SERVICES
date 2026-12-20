import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  limit,
  orderBy,
  where,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  ClipboardList,
  CreditCard,
  BarChart3,
  Briefcase,
  Users,
  Activity,
  Settings,
  AlertTriangle,
  BookOpen,
  RefreshCw,
  ShieldAlert,
  Bell,
} from 'lucide-react';
import { db, dayKeyNow, emailToAllowlistKey } from '../lib/firebase';
import { ADMIN_NOTIFICATIONS_CHANNEL } from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { orderStatusLabel, paymentRecordStatusLabel, paymentStatusLabel, t } from '../lib/i18n';
import {
  AdminAllowlistRecord,
  AgentExecutionRecord,
  AuditLogRecord,
  BusinessExpenseRecord,
  NotificationRecord,
  OrderRecord,
  PaymentRecord,
  ProductionTaskRecord,
  QuotationRecord,
  ServiceItem,
  SystemSettingRecord,
  TeamMemberRecord,
  UserProfile,
} from '../types/domain';
import { AdminOrderDrawer } from './AdminOrderDrawer';
import { AdminAnalytics } from './AdminAnalytics';
import {
  AdminLogsPanel,
  AdminServicesManager,
  AdminSettingsPanel,
  AdminTeamAndAllowlist,
} from './AdminModules';
import { AdminGuidePanel } from './AdminGuidePanel';
import { NotificationsFeed } from './NotificationsFeed';

export type AdminTab =
  | 'today'
  | 'orders'
  | 'notifications'
  | 'payments'
  | 'analytics'
  | 'services'
  | 'team'
  | 'logs'
  | 'settings'
  | 'guide';

interface AdminDashboardProps {
  initialTab?: AdminTab;
  initialOrderId?: string;
}

export function AdminDashboard({ initialTab = 'today', initialOrderId }: AdminDashboardProps = {}) {
  const { isAdmin, isFounder, firebaseUser, allowlistDebug, refreshProfiles, language } = useAuth();
  const isFr = language === 'fr';
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tasks, setTasks] = useState<ProductionTaskRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [expenses, setExpenses] = useState<BusinessExpenseRecord[]>([]);
  const [team, setTeam] = useState<TeamMemberRecord[]>([]);
  const [allowlist, setAllowlist] = useState<AdminAllowlistRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [executions, setExecutions] = useState<AgentExecutionRecord[]>([]);
  const [audits, setAudits] = useState<AuditLogRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [settings, setSettings] = useState<SystemSettingRecord | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [handledOrderId, setHandledOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [listenerError, setListenerError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialOrderId && initialOrderId !== handledOrderId && orders.length > 0) {
      const target = orders.find((o) => o.id === initialOrderId);
      if (target) {
        setSelectedOrder(target);
        setHandledOrderId(initialOrderId);
      }
    }
  }, [initialOrderId, handledOrderId, orders]);

  useEffect(() => {
    if (!isAdmin) return;
    setListenerError('');

    const u1 = onSnapshot(
      query(collection(db, 'orders'), limit(150)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as OrderRecord))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setOrders(rows);
        setSelectedOrder((curr) => (curr ? rows.find((r) => r.id === curr.id) || curr : null));
      },
      (err) => {
        console.warn('Orders listener denied:', err);
        setListenerError(
          isFr
            ? 'Accès refusé à certaines données (orders). Vérifiez que votre compte est bien actif en tant que ADMIN.'
            : 'تعذر تحميل بعض البيانات الإدارية (الطلبات). تأكد من أن صلاحية ADMIN مفعّلة لحسابك وأن بريدك موثق.',
        );
      },
    );

    const u2 = onSnapshot(
      query(collection(db, 'quotations'), limit(100)),
      (s) => setQuotations(s.docs.map((d) => ({ id: d.id, ...d.data() } as QuotationRecord))),
    );
    const u3 = onSnapshot(
      query(collection(db, 'payments'), limit(100)),
      (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentRecord))),
    );
    const u4 = onSnapshot(
      query(collection(db, 'production_tasks'), limit(150)),
      (s) => setTasks(s.docs.map((d) => ({ id: d.id, ...d.data() } as ProductionTaskRecord))),
    );
    const u5 = onSnapshot(
      query(collection(db, 'services'), orderBy('orderIndex', 'asc'), limit(100)),
      (s) => setServices(s.docs.map((d) => ({ id: d.id, ...d.data() } as ServiceItem))),
    );
    const u6 = onSnapshot(
      query(collection(db, 'business_expenses'), limit(100)),
      (s) => setExpenses(s.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessExpenseRecord))),
    );
    const u7 = onSnapshot(
      query(collection(db, 'team_assignments'), limit(50)),
      (s) => setTeam(s.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMemberRecord))),
    );
    const u8 = onSnapshot(
      query(collection(db, 'admin_allowlist'), limit(50)),
      (s) => setAllowlist(s.docs.map((d) => ({ id: d.id, ...d.data() } as AdminAllowlistRecord))),
    );
    const u9 = onSnapshot(
      query(collection(db, 'agent_executions'), limit(100)),
      (s) =>
        setExecutions(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as AgentExecutionRecord))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
    );
    const u10 = onSnapshot(
      query(collection(db, 'audit_logs'), limit(100)),
      (s) =>
        setAudits(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as AuditLogRecord))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
    );
    const u11 = onSnapshot(doc(db, 'system_settings', 'public'), (s) => {
      if (s.exists()) setSettings(s.data() as SystemSettingRecord);
    });
    const u12 = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (s) =>
        setUsers(
          s.docs
            .map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        ),
      () => {},
    );
    const u13 = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('recipientId', '==', ADMIN_NOTIFICATIONS_CHANNEL),
        limit(50),
      ),
      (s) =>
        setNotifications(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
      () => {},
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
      u9();
      u10();
      u11();
      u12();
      u13();
    };
  }, [isAdmin]);

  const handleRecheckAccess = async () => {
    setCheckingAccess(true);
    try {
      await refreshProfiles();
    } finally {
      setCheckingAccess(false);
    }
  };

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-20 p-8 sm:p-10 rounded-2xl bg-white border border-[#E4DFD4] shadow-sm text-center space-y-4">
        <h1 className="font-display-agency text-2xl text-[#0B1B33]">
          {isFr ? 'Accès restreint' : 'دخول مقيد'}
        </h1>
        <p className="text-sm text-[#3A4A60] leading-relaxed">
          {isFr
            ? 'La console d’administration est réservée au fondateur vérifié et aux administrateurs autorisés.'
            : 'لوحة الإدارة مخصصة حصريًا للمؤسس الموثق والمديرين المخوّلين.'}
        </p>
        {firebaseUser && (
          <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E4DFD4] text-xs text-[#3A4A60] space-y-1.5 text-start">
            <p>
              <strong className="text-[#0B1B33]">{isFr ? 'Compte connecté :' : 'الحساب الحالي:'}</strong>{' '}
              <span dir="ltr">{firebaseUser.email}</span>
              {' '}
              <span className={firebaseUser.emailVerified ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                ({firebaseUser.emailVerified ? (isFr ? 'vérifié' : 'موثق') : (isFr ? 'non vérifié' : 'غير موثق')})
              </span>
            </p>
            <p className="font-mono text-[11px] break-all">
              <strong className="text-[#0B1B33] font-sans">UID:</strong> {firebaseUser.uid}
            </p>
            {allowlistDebug && (
              <p className="font-mono text-[11px] text-[#5F6F84] break-all" dir="ltr">
                {allowlistDebug}
              </p>
            )}
            <p className="text-[11px] text-[#5F6F84] pt-1">
              {isFr
                ? 'Si le fondateur vient d’activer vos droits par e-mail, cliquez sur le bouton ci-dessous.'
                : 'إذا كان المؤسس قد فعّل صلاحياتك ببريدك الإلكتروني للتو، اضغط الزر أدناه لإعادة التحقق فورًا.'}
            </p>
          </div>
        )}
        {firebaseUser && (
          <button
            onClick={handleRecheckAccess}
            disabled={checkingAccess}
            className="agency-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingAccess ? 'animate-spin' : ''}`} />
            {isFr ? 'Vérifier mes permissions' : 'إعادة التحقق من الصلاحيات'}
          </button>
        )}
      </div>
    );
  }

  const tz = settings?.timezone || 'UTC';
  const todayKey = dayKeyNow(tz);

  const todaysOrders = orders.filter((o) => o.dayKey === todayKey);
  const requiringAction = orders.filter((o) =>
    [
      'NEW_REQUEST',
      'WAITING_FOR_INFORMATION',
      'QUOTATION_PREPARATION',
      'PAYMENT_SUBMITTED',
      'PAYMENT_VERIFICATION',
      'QUALITY_REVIEW',
      'PREVIEW_READY',
      'DELIVERY_FAILED',
      'BLOCKED',
    ].includes(o.status),
  );
  const inProduction = orders.filter((o) =>
    ['IN_PRODUCTION', 'QUALITY_REVIEW', 'CORRECTION_REQUIRED'].includes(o.status),
  );
  const completedToday = orders.filter(
    (o) => o.status === 'DELIVERED' && (o.completedAt || o.updatedAt).slice(0, 10) === todayKey,
  );
  const urgentAlerts = orders.filter(
    (o) =>
      o.priority === 'URGENT' ||
      o.status === 'BLOCKED' ||
      o.status === 'DELIVERY_FAILED' ||
      o.paymentStatus === 'PENDING_VERIFICATION' ||
      (o.deadline && o.deadline < todayKey && o.status !== 'DELIVERED' && o.status !== 'CANCELLED'),
  );

  const taskProgressFor = (orderId: string) => {
    const oTasks = tasks.filter((tk) => tk.orderId === orderId);
    if (oTasks.length === 0) return '0 / 0';
    const done = oTasks.filter((tk) => tk.status === 'COMPLETED').length;
    return `${done} / ${oTasks.length} (${Math.round((done / oTasks.length) * 100)}%)`;
  };

  const formatTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(isFr ? 'fr-FR' : 'ar-DZ', {
        timeZone: tz,
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 16);
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'today', label: t(language, 'todaysOrders'), icon: LayoutDashboard },
    { id: 'orders', label: t(language, 'allOrders'), icon: ClipboardList },
    {
      id: 'notifications',
      label: isFr ? 'Notifications' : 'الإشعارات',
      icon: Bell,
      count: unreadNotifs,
    },
    { id: 'payments', label: t(language, 'paymentsAdmin'), icon: CreditCard },
    { id: 'analytics', label: t(language, 'analytics'), icon: BarChart3 },
    { id: 'services', label: t(language, 'servicesAdmin'), icon: Briefcase },
    { id: 'team', label: t(language, 'teamAndAccess'), icon: Users },
    { id: 'logs', label: t(language, 'aiAgents'), icon: Activity },
    { id: 'settings', label: t(language, 'settings'), icon: Settings },
    { id: 'guide', label: isFr ? 'Guide interne' : 'دليل التشغيل', icon: BookOpen },
  ];

  const renderOrderTable = (rows: OrderRecord[], emptyLabel: string) => (
    <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-[#5F6F84]">
          <tr>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colOrder')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colClient')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colService')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colSubmitted')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colStatus')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colPayment')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colDeadline')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colProgress')}</th>
            <th className="text-start py-3 px-4 font-medium">{t(language, 'colPriority')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F2F0EB]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-10 text-center text-[#667385]">
                {emptyLabel}
              </td>
            </tr>
          ) : (
            rows.map((o) => (
              <tr
                key={o.id}
                onClick={() => setSelectedOrder(o)}
                className="hover:bg-[#F8F7F4] cursor-pointer transition-colors"
              >
                <td className="py-3 px-4 font-mono text-[#0F2038] font-medium tabular-nums whitespace-nowrap">
                  {o.orderNumber}
                </td>
                <td className="py-3 px-4 text-[#0F2038] whitespace-nowrap">{o.clientName}</td>
                <td className="py-3 px-4 text-[#3E4C61] whitespace-nowrap">
                  {o.serviceName}
                </td>
                <td className="py-3 px-4 text-[#667385] tabular-nums whitespace-nowrap">
                  {formatTime(o.createdAt)}
                </td>
                <td className="py-3 px-4 text-[#0F2038] font-medium whitespace-nowrap">
                  {orderStatusLabel(language, o.status)}
                </td>
                <td className="py-3 px-4 text-[#3E4C61] whitespace-nowrap">
                  {paymentStatusLabel(language, o.paymentStatus)}
                </td>
                <td className="py-3 px-4 text-[#667385] tabular-nums whitespace-nowrap">
                  {o.deadline || '—'}
                </td>
                <td className="py-3 px-4 text-[#667385] tabular-nums whitespace-nowrap">
                  {taskProgressFor(o.id)}
                </td>
                <td className="py-3 px-4 font-medium whitespace-nowrap">{o.priority}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  const filteredAllOrders = orders.filter((o) => {
    if (!search.trim()) return true;
    const h = `${o.orderNumber} ${o.clientName} ${o.serviceName} ${o.status}`.toLowerCase();
    return h.includes(search.toLowerCase());
  });

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-[#F7F5F0]">
      <aside className="w-full lg:w-64 shrink-0 navy-brand-surface text-[#F7F5F0] p-4 sm:p-5 flex flex-col gap-5 border-b lg:border-b-0 lg:border-e border-[#B5924C]/20">
        <div>
          <p className="text-[11px] font-medium text-[#D4B77A] mb-1">
            {isFounder ? t(language, 'founderConsole') : t(language, 'adminConsole')}
          </p>
          <p className="text-xs text-[#CFD8E5] truncate">{firebaseUser.email}</p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] ${
                  active
                    ? 'bg-[#163056] text-[#FFFFFF] shadow-xs'
                    : 'text-[#CFD8E5] hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4B77A]' : 'text-[#9FB0C6]'}`} />
                  {item.label}
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.count > 99 ? '99+' : item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-full overflow-x-hidden">
        {listenerError && (
          <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-900 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {listenerError}
            </span>
            <button
              onClick={handleRecheckAccess}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-800 font-semibold cursor-pointer"
            >
              {isFr ? 'Actualiser' : 'تحديث الصلاحيات'}
            </button>
          </div>
        )}
        {isFounder &&
          tab !== 'team' &&
          (() => {
            const missingCount = team.filter((m) => {
              const e = m.memberEmail.trim().toLowerCase();
              const k = emailToAllowlistKey(e);
              return !allowlist.some(
                (a) =>
                  a.active &&
                  a.role === 'ADMIN' &&
                  (a.id === k || a.email.trim().toLowerCase() === e),
              );
            }).length;
            const unsyncedCount = allowlist.filter((a) => {
              if (!a.active) return false;
              const e = a.email.trim().toLowerCase();
              const k = emailToAllowlistKey(e);
              const u = users.find((usr) => usr.email.trim().toLowerCase() === e);
              const hasEmailDoc = allowlist.some((x) => x.id === k && x.active && x.role === a.role);
              const hasUidDoc = !u || allowlist.some((x) => x.id === u.uid && x.active && x.role === a.role);
              return !hasEmailDoc || !hasUidDoc;
            }).length;
            if (missingCount === 0 && unsyncedCount === 0) return null;
            return (
              <div className="mb-5 p-4 rounded-2xl bg-[#FAF4E6] border border-[#D4B77A] text-xs text-[#0B1B33] flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-medium">
                  <ShieldAlert className="w-4 h-4 text-[#8C6A2E] shrink-0" />
                  {missingCount > 0
                    ? isFr
                      ? `${missingCount} membre(s) de l’équipe n’ont pas encore accès à la console d’administration.`
                      : `يوجد ${missingCount} عضو/وكيل في قائمة الفريق لا يملك صلاحية دخول إلى لوحة الإدارة بعد.`
                    : isFr
                      ? `${unsyncedCount} entrée(s) de permissions doivent être synchronisées avec la clé e-mail / UID.`
                      : `توجد ${unsyncedCount} صلاحية تحتاج إلى مزامنة مفتاح البريد الإلكتروني / UID كي تعمل فورًا.`}
                </span>
                <button
                  onClick={() => setTab('team')}
                  className="agency-btn-primary px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  {isFr ? 'Corriger maintenant' : 'إصلاح ومزامنة الآن'}
                </button>
              </div>
            );
          })()}
        {tab === 'today' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs text-[#8C6A2E] font-medium mb-1 tabular-nums">
                  {todayKey} ({tz})
                </p>
                <h1 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33]">
                  {t(language, 'todaysOrders')}
                </h1>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: t(language, 'todaysOrders'), val: todaysOrders.length, tone: 'text-[#0B1B33]' },
                { label: t(language, 'actionRequired'), val: requiringAction.length, tone: 'text-[#8C6A2E]' },
                { label: t(language, 'inProduction'), val: inProduction.length, tone: 'text-[#0B1B33]' },
                { label: t(language, 'completedToday'), val: completedToday.length, tone: 'text-emerald-800' },
              ].map((stat) => (
                <div key={stat.label} className="bg-white rounded-xl border border-[#E4DFD4] p-5">
                  <p className="text-xs text-[#5F6F84]">{stat.label}</p>
                  <p className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1 ${stat.tone}`}>{stat.val}</p>
                </div>
              ))}
            </div>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#0F2038]">
                {t(language, 'todaysOrders')} ({todaysOrders.length})
              </h2>
              {renderOrderTable(
                todaysOrders,
                isFr ? 'Aucune nouvelle commande reçue aujourd’hui.' : 'لم تصل طلبات جديدة اليوم بعد.',
              )}
            </section>

            {urgentAlerts.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-red-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  {t(language, 'urgentAlerts')} ({urgentAlerts.length})
                </h2>
                {renderOrderTable(urgentAlerts, '')}
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#0F2038]">
                {t(language, 'actionRequired')} ({requiringAction.length})
              </h2>
              {renderOrderTable(
                requiringAction,
                isFr ? 'Toutes les commandes sont à jour.' : 'جميع الطلبات محدّثة حاليًا.',
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#0F2038]">
                {t(language, 'inProduction')} ({inProduction.length})
              </h2>
              {renderOrderTable(
                inProduction,
                isFr ? 'Aucune commande en cours de production.' : 'لا توجد طلبات قيد التنفيذ حاليًا.',
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#0F2038]">
                {t(language, 'completedToday')} ({completedToday.length})
              </h2>
              {renderOrderTable(
                completedToday,
                isFr ? 'Aucune commande terminée aujourd’hui.' : 'لا توجد طلبات مكتملة اليوم بعد.',
              )}
            </section>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display-agency text-2xl text-[#0F2038]">
                {t(language, 'allOrders')} ({orders.length})
              </h1>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isFr ? 'Rechercher une commande...' : 'ابحث برقم الطلب أو العميل أو الخدمة...'}
                className="agency-input w-full sm:w-72 px-3.5 py-2.5 text-xs min-h-[42px]"
              />
            </div>
            {renderOrderTable(filteredAllOrders, isFr ? 'Aucune commande.' : 'لا توجد طلبات.')}
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-5">
            <h1 className="font-display-agency text-2xl text-[#0B1B33]">{t(language, 'paymentsAdmin')}</h1>
            <p className="text-xs text-[#5F6F84]">{t(language, 'receiptDisclaimer')}</p>
            <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-[#5F6F84]">
                  <tr>
                    <th className="text-start py-3 px-4">{t(language, 'colOrder')}</th>
                    <th className="text-start py-3 px-4">{t(language, 'colMethod')}</th>
                    <th className="text-start py-3 px-4">{t(language, 'colReference')}</th>
                    <th className="text-end py-3 px-4">{t(language, 'colAmount')}</th>
                    <th className="text-start py-3 px-4">{t(language, 'colStatus')}</th>
                    <th className="text-start py-3 px-4">{t(language, 'colDate')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F0EB]">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#667385]">
                        {t(language, 'noPaymentsYet')}
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          const ord = orders.find((o) => o.id === p.orderId);
                          if (ord) setSelectedOrder(ord);
                        }}
                        className="hover:bg-[#F8F7F4] cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums font-medium">{p.orderNumber}</td>
                        <td className="py-3 px-4">{p.method}</td>
                        <td className="py-3 px-4 font-mono">{p.referenceNumber || '—'}</td>
                        <td className="py-3 px-4 text-end tabular-nums">
                          {p.amount} {p.currency}
                        </td>
                        <td className="py-3 px-4 font-semibold">{paymentRecordStatusLabel(language, p.status)}</td>
                        <td className="py-3 px-4 tabular-nums">{p.paymentDate || p.createdAt.slice(0, 10)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'analytics' && (
          <AdminAnalytics
            orders={orders}
            quotations={quotations}
            payments={payments}
            expenses={expenses}
          />
        )}

        {tab === 'notifications' && (
          <NotificationsFeed
            items={notifications}
            mode="admin"
            language={language}
            timeZone={tz}
            onOpenOrder={(orderId) => {
              const ord = orders.find((o) => o.id === orderId);
              if (ord) setSelectedOrder(ord);
            }}
          />
        )}

        {tab === 'services' && <AdminServicesManager services={services} />}
        {tab === 'team' && <AdminTeamAndAllowlist team={team} allowlist={allowlist} users={users} />}
        {tab === 'logs' && <AdminLogsPanel executions={executions} audits={audits} />}
        {tab === 'settings' && <AdminSettingsPanel settings={settings} />}
        {tab === 'guide' && <AdminGuidePanel />}
      </main>

      {selectedOrder && (
        <AdminOrderDrawer
          order={selectedOrder}
          watermarkText={settings?.previewWatermark || 'Brahim Machet – PREVIEW'}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
}
