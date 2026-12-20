import { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  ADMIN_NOTIFICATIONS_CHANNEL,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { NotificationRecord } from '../types/domain';
import { formatNotificationTime, severityMeta } from './NotificationsFeed';

interface NotificationsBellProps {
  onViewAll: (channel: 'client' | 'admin') => void;
  onOpenOrder: (orderId: string, channel: 'client' | 'admin') => void;
}

export function NotificationsBell({ onViewAll, onOpenOrder }: NotificationsBellProps) {
  const { firebaseUser, isAdmin, language } = useAuth();
  const isFr = language === 'fr';
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const channel: 'client' | 'admin' = isAdmin ? 'admin' : 'client';
  const recipientId = isAdmin ? ADMIN_NOTIFICATIONS_CHANNEL : firebaseUser?.uid || '';

  useEffect(() => {
    if (!firebaseUser || !recipientId) {
      setItems([]);
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', recipientId),
      limit(isAdmin ? 40 : 30),
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setItems(rows);
      },
      (err) => {
        console.warn('Notifications bell listener skipped:', err);
      },
    );

    return () => unsub();
  }, [firebaseUser, recipientId, isAdmin]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  if (!firebaseUser) return null;

  const unreadCount = items.filter((n) => !n.read).length;
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          channel === 'admin'
            ? isFr
              ? 'Notifications d’administration'
              : 'إشعارات الإدارة'
            : isFr
              ? 'Mes notifications'
              : 'إشعاراتي'
        }
        aria-expanded={open}
        className={`relative min-w-[40px] min-h-[40px] px-2.5 rounded-lg border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
          open
            ? 'bg-[#0B1B33] text-[#F7F5F0] border-[#0B1B33]'
            : unreadCount > 0
              ? 'bg-[#FAF4E6] text-[#0B1B33] border-[#D4B77A] hover:bg-[#0B1B33] hover:text-[#F7F5F0] hover:border-[#0B1B33]'
              : 'bg-[#FFFFFF] text-[#3A4A60] border-[#E4DFD4] hover:border-[#B5924C] hover:text-[#0B1B33]'
        }`}
      >
        <Bell className="w-4 h-4 shrink-0" />
        {unreadCount > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed sm:absolute top-16 sm:top-full sm:mt-2 inset-x-3 sm:inset-x-auto sm:end-0 sm:w-[390px] bg-white rounded-2xl border border-[#E4DFD4] shadow-2xl z-50 overflow-hidden"
          role="dialog"
          aria-label={isFr ? 'Centre de notifications' : 'مركز الإشعارات'}
        >
          <div className="navy-brand-surface px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#D4B77A]">
                {channel === 'admin'
                  ? isFr
                    ? 'Administration'
                    : 'إشعارات الإدارة'
                  : isFr
                    ? 'Espace client'
                    : 'إشعاراتي'}
              </p>
              <p className="text-xs font-semibold text-white">
                {unreadCount > 0
                  ? isFr
                    ? `${unreadCount} non lue(s)`
                    : `${unreadCount} إشعار غير مقروء`
                  : isFr
                    ? 'Tout est lu'
                    : 'لا توجد إشعارات جديدة'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(items)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-medium text-[#F7F5F0] transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#D4B77A]" />
                {isFr ? 'Tout lire' : 'قراءة الكل'}
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#EFECE5]">
            {items.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell className="w-6 h-6 text-[#CFC7B8] mx-auto" />
                <p className="text-xs text-[#5F6F84]">
                  {isFr ? 'Aucune notification pour le moment.' : 'لا توجد إشعارات حالياً.'}
                </p>
              </div>
            ) : (
              items.slice(0, 8).map((n) => {
                const meta = severityMeta(n.severity, language);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      if (!n.read) await markNotificationRead(n.id);
                      setOpen(false);
                      if (n.orderId) {
                        onOpenOrder(n.orderId, channel);
                      } else {
                        onViewAll(channel);
                      }
                    }}
                    className={`w-full text-start p-3.5 border-s-4 transition-colors cursor-pointer hover:bg-[#F7F5F0] ${
                      meta.border
                    } ${n.read ? 'bg-white' : 'bg-[#FCFBF8]'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs leading-snug ${n.read ? 'font-medium text-[#0B1B33]' : 'font-semibold text-[#0B1B33]'}`}>
                        {!n.read && (
                          <span className={`inline-block w-1.5 h-1.5 rounded-full me-1.5 align-middle ${meta.dot}`} />
                        )}
                        {n.title}
                      </p>
                      {n.orderId && <ExternalLink className="w-3 h-3 text-[#8C6A2E] shrink-0 mt-0.5" />}
                    </div>
                    <p className="text-[11px] text-[#3A4A60] line-clamp-2 mt-1 leading-relaxed">{n.message}</p>
                    <p className="text-[10px] text-[#5F6F84] tabular-nums mt-1.5">
                      {formatNotificationTime(n.createdAt, language)}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onViewAll(channel);
            }}
            className="w-full py-3 text-center text-xs font-semibold text-[#0B1B33] bg-[#F7F5F0] hover:bg-[#EFECE5] border-t border-[#E4DFD4] transition-colors cursor-pointer"
          >
            {isFr ? 'Voir toutes les notifications' : 'عرض جميع الإشعارات'}
          </button>
        </div>
      )}
    </div>
  );
}
