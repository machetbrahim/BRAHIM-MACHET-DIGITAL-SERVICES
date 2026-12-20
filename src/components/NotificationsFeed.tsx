import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  Info,
} from 'lucide-react';
import { Language, NotificationRecord } from '../types/domain';
import { markAllNotificationsRead, markNotificationRead } from '../lib/firestoreHelpers';

interface NotificationsFeedProps {
  items: NotificationRecord[];
  mode: 'client' | 'admin';
  language: Language;
  onOpenOrder?: (orderId: string) => void;
  timeZone?: string;
}

type FilterMode = 'all' | 'unread' | 'urgent';

export function formatNotificationTime(iso: string, language: Language, timeZone?: string) {
  try {
    return new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'ar-DZ', {
      ...(timeZone ? { timeZone } : {}),
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function severityMeta(severity: NotificationRecord['severity'], language: Language) {
  const isFr = language === 'fr';
  switch (severity) {
    case 'URGENT':
      return {
        label: isFr ? 'Urgent' : 'عاجل',
        badge: 'bg-red-50 text-red-800 border-red-200',
        border: 'border-s-red-600',
        dot: 'bg-red-600',
        icon: AlertTriangle,
        iconTone: 'text-red-700',
      };
    case 'WARNING':
      return {
        label: isFr ? 'Action requise' : 'يتطلب إجراء',
        badge: 'bg-amber-50 text-amber-900 border-amber-200',
        border: 'border-s-amber-500',
        dot: 'bg-amber-500',
        icon: AlertTriangle,
        iconTone: 'text-amber-700',
      };
    case 'SUCCESS':
      return {
        label: isFr ? 'Confirmé' : 'تم التأكيد',
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        border: 'border-s-emerald-600',
        dot: 'bg-emerald-600',
        icon: CheckCircle2,
        iconTone: 'text-emerald-700',
      };
    default:
      return {
        label: isFr ? 'Information' : 'إشعار',
        badge: 'bg-[#FAF4E6] text-[#8C6A2E] border-[#E4D5B1]',
        border: 'border-s-[#B5924C]',
        dot: 'bg-[#B5924C]',
        icon: Info,
        iconTone: 'text-[#8C6A2E]',
      };
  }
}

export function NotificationsFeed({
  items,
  mode,
  language,
  onOpenOrder,
  timeZone,
}: NotificationsFeedProps) {
  const isFr = language === 'fr';
  const [filter, setFilter] = useState<FilterMode>('all');
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = items.filter((n) => !n.read).length;
  const urgentCount = items.filter((n) => n.severity === 'URGENT' && !n.read).length;

  const filtered = items.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter === 'urgent') return n.severity === 'URGENT';
    return true;
  });

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(items);
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#8C6A2E] font-medium mb-1">
            {mode === 'admin'
              ? isFr
                ? 'Canal interne de gestion'
                : 'قناة تنبيهات الإدارة الداخلية'
              : isFr
                ? 'Mises à jour de vos commandes'
                : 'تحديثات طلباتك المباشرة'}
          </p>
          <h1 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#B5924C] shrink-0" />
            <span>
              {mode === 'admin'
                ? isFr
                  ? 'Notifications d’administration'
                  : 'إشعارات الإدارة'
                : isFr
                  ? 'Mes notifications'
                  : 'إشعاراتي'}
            </span>
          </h1>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || markingAll}
          onClick={handleMarkAll}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-[#CFC7B8] bg-white text-[#0B1B33] hover:border-[#0B1B33] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[42px]"
        >
          <CheckCheck className="w-4 h-4 text-[#8C6A2E]" />
          {isFr ? 'Tout marquer comme lu' : 'تحديد الكل كمقروء'}
          {unreadCount > 0 && (
            <span className="font-mono text-[11px] text-[#8C6A2E] tabular-nums">({unreadCount})</span>
          )}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: isFr ? `Tous (${items.length})` : `الكل (${items.length})` },
            { id: 'unread', label: isFr ? `Non lus (${unreadCount})` : `غير مقروء (${unreadCount})` },
            {
              id: 'urgent',
              label: isFr
                ? `Urgents (${urgentCount > 0 ? urgentCount : items.filter((n) => n.severity === 'URGENT').length})`
                : `عاجل (${urgentCount > 0 ? urgentCount : items.filter((n) => n.severity === 'URGENT').length})`,
            },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[38px] border ${
              filter === chip.id
                ? 'bg-[#0B1B33] text-[#F7F5F0] border-[#0B1B33]'
                : 'bg-white text-[#3A4A60] border-[#E4DFD4] hover:border-[#B5924C]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-hidden divide-y divide-[#EFECE5] shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#CFC7B8] mx-auto" />
            <p className="text-sm font-medium text-[#0B1B33]">
              {filter === 'unread'
                ? isFr
                  ? 'Aucune notification non lue.'
                  : 'لا توجد إشعارات غير مقروءة.'
                : filter === 'urgent'
                  ? isFr
                    ? 'Aucune alerte urgente.'
                    : 'لا توجد تنبيهات عاجلة.'
                  : isFr
                    ? 'Aucune notification pour le moment.'
                    : 'لا توجد إشعارات حالياً.'}
            </p>
            <p className="text-xs text-[#5F6F84]">
              {mode === 'admin'
                ? isFr
                  ? 'Les nouvelles commandes, justificatifs de paiement, décisions de devis et brouillons en attente apparaîtront ici en temps réel.'
                  : 'ستظهر هنا فورياً تنبيهات الطلبات الجديدة، إيصالات الدفع، قرارات عروض الأسعار، والمسودات التي تنتظر الاعتماد.'
                : isFr
                  ? 'Vous serez informé ici de l’évolution de vos demandes, devis, aperçus et paiements.'
                  : 'ستصلك هنا تنبيهات حول حالة طلباتك، عروض الأسعار، المعاينات، وتأكيد الدفع فور حدوثها.'}
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const meta = severityMeta(n.severity, language);
            const Icon = meta.icon;
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 border-s-4 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  meta.border
                } ${n.read ? 'bg-white' : 'bg-[#FCFBF8]'}`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.badge}`}
                  >
                    <Icon className={`w-4 h-4 ${meta.iconTone}`} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && (
                        <span
                          aria-label={isFr ? 'Non lu' : 'غير مقروء'}
                          className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`}
                        />
                      )}
                      <h3 className={`text-sm ${n.read ? 'font-medium text-[#0B1B33]' : 'font-semibold text-[#0B1B33]'}`}>
                        {n.title}
                      </h3>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${meta.badge}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#3A4A60] leading-relaxed">{n.message}</p>
                    <p className="text-[11px] text-[#5F6F84] tabular-nums pt-0.5">
                      {formatNotificationTime(n.createdAt, language, timeZone)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pt-0.5">
                  {n.orderId && onOpenOrder && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!n.read) await markNotificationRead(n.id);
                        onOpenOrder(n.orderId!);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1B33] text-[#F7F5F0] hover:bg-[#163056] transition-colors cursor-pointer min-h-[38px]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#D4B77A]" />
                      {isFr ? 'Voir la commande' : 'فتح الطلب'}
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#CFC7B8] bg-white text-[#3A4A60] hover:border-[#0B1B33] hover:text-[#0B1B33] transition-colors cursor-pointer min-h-[38px]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {isFr ? 'Marquer lu' : 'كمقروء'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
