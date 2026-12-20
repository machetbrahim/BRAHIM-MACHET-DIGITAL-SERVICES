import { useState } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { t } from '../lib/i18n';
import { Language } from '../types/domain';
import { NotificationsBell } from './NotificationsBell';

export type AppRoute =
  | 'home'
  | 'services'
  | 'request'
  | 'login'
  | 'client-dashboard'
  | 'client-orders'
  | 'client-notifications'
  | 'client-payments'
  | 'client-profile'
  | 'client-support'
  | 'admin'
  | 'admin-notifications'
  | 'team';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (r: AppRoute) => void;
  onOpenOrder?: (orderId: string, channel: 'client' | 'admin') => void;
}

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
];

export function Header({ route, onNavigate, onOpenOrder }: HeaderProps) {
  const { firebaseUser, isAdmin, isTeamMember, language, setLanguage, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppRoute; label: string; badge?: boolean }[] = [
    { id: 'home', label: t(language, 'navHome') },
    { id: 'services', label: t(language, 'navServices') },
    { id: 'request', label: t(language, 'navRequest') },
  ];

  if (firebaseUser) {
    navItems.push({ id: 'client-dashboard', label: t(language, 'navDashboard') });
  }
  if (isAdmin) {
    navItems.push({ id: 'admin', label: t(language, 'navAdmin'), badge: true });
  } else if (isTeamMember) {
    navItems.push({ id: 'team', label: t(language, 'teamWorkspace'), badge: true });
  }

  const go = (id: AppRoute) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E4DFD4]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Clean single-line brand wordmark with subtle navy-gold monogram */}
        <button
          onClick={() => go('home')}
          className="flex items-center gap-2.5 text-[#0B1B33] whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-md bg-[#0B1B33] border border-[#B5924C]/60 flex items-center justify-center text-[11px] font-bold tracking-wider text-[#D4B77A] shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
          >
            BM
          </span>
          <span className="font-display-agency text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            {t(language, 'brand')}
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm text-[#3A4A60]" aria-label={language === 'ar' ? 'التنقل الرئيسي' : 'Navigation principale'}>
          {navItems.map((item) => {
            const active =
              route === item.id ||
              (item.id === 'client-dashboard' && route.startsWith('client-')) ||
              (item.id === 'admin' && route.startsWith('admin'));
            if (item.badge) {
              return (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B1B33] text-[#F7F5F0]'
                      : 'bg-[#FAF4E6] text-[#0B1B33] border border-[#D4B77A] hover:bg-[#0B1B33] hover:text-[#F7F5F0] hover:border-[#0B1B33]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  {item.label}
                </button>
              );
            }
            return (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0B1B33] font-semibold'
                    : 'hover:text-[#0B1B33]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#B5924C] transition-opacity duration-200 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact language selector, notifications bell & primary action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {firebaseUser && (
            <NotificationsBell
              onViewAll={(channel) => go(channel === 'admin' ? 'admin-notifications' : 'client-notifications')}
              onOpenOrder={(orderId, channel) => {
                setMobileOpen(false);
                if (onOpenOrder) {
                  onOpenOrder(orderId, channel);
                } else {
                  go(channel === 'admin' ? 'admin' : 'client-orders');
                }
              }}
            />
          )}

          <div
            className="flex items-center bg-[#F3F0E9] p-0.5 rounded-lg border border-[#E4DFD4]"
            role="group"
            aria-label={language === 'ar' ? 'اختيار اللغة' : 'Langue'}
          >
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                onClick={() => setLanguage(opt.code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  language === opt.code
                    ? 'bg-[#FFFFFF] text-[#0B1B33] shadow-xs'
                    : 'text-[#5F6F84] hover:text-[#0B1B33]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {firebaseUser ? (
            <button
              onClick={async () => {
                await signOut();
                go('home');
              }}
              className="px-4 py-2 text-xs font-semibold text-[#0B1B33] border border-[#CFC7B8] hover:border-[#0B1B33] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(language, 'signOut')}
            </button>
          ) : (
            <button
              onClick={() => go('login')}
              className="agency-btn-primary px-5 py-2.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(language, 'navLogin')}
            </button>
          )}
        </div>

        {/* Mobile bell + menu trigger */}
        <div className="lg:hidden flex items-center gap-2 shrink-0">
          {firebaseUser && (
            <NotificationsBell
              onViewAll={(channel) => go(channel === 'admin' ? 'admin-notifications' : 'client-notifications')}
              onOpenOrder={(orderId, channel) => {
                setMobileOpen(false);
                if (onOpenOrder) {
                  onOpenOrder(orderId, channel);
                } else {
                  go(channel === 'admin' ? 'admin' : 'client-orders');
                }
              }}
            />
          )}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#0B1B33] hover:bg-[#F3F0E9] transition-colors cursor-pointer"
            aria-label={language === 'ar' ? 'فتح القائمة' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#E4DFD4] px-5 py-5 space-y-4 shadow-lg">
          <nav className="flex flex-col gap-1 text-sm text-[#0B1B33]">
            {navItems.map((item) => {
              const active =
                route === item.id ||
                (item.id === 'client-dashboard' && route.startsWith('client-')) ||
                (item.id === 'admin' && route.startsWith('admin'));
              return (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  className={`flex items-center gap-2 text-start px-3 py-2.5 min-h-[44px] rounded-lg font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B1B33] text-[#F7F5F0]'
                      : item.badge
                        ? 'bg-[#FAF4E6] text-[#0B1B33] border border-[#D4B77A]'
                        : 'hover:bg-[#F3F0E9] text-[#0B1B33]'
                  }`}
                >
                  {item.badge && <ShieldCheck className="w-4 h-4 shrink-0 text-[#8C6A2E]" />}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[#E4DFD4] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center bg-[#F3F0E9] p-0.5 rounded-lg border border-[#E4DFD4]">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  onClick={() => setLanguage(opt.code)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer min-h-[40px] ${
                    language === opt.code
                      ? 'bg-[#FFFFFF] text-[#0B1B33] shadow-xs'
                      : 'text-[#5F6F84]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {firebaseUser ? (
              <button
                onClick={async () => {
                  await signOut();
                  go('home');
                }}
                className="px-4 py-2.5 min-h-[44px] text-xs font-semibold text-[#0B1B33] border border-[#CFC7B8] rounded-lg cursor-pointer"
              >
                {t(language, 'signOut')}
              </button>
            ) : (
              <button
                onClick={() => go('login')}
                className="agency-btn-primary px-5 py-2.5 min-h-[44px] text-xs font-semibold rounded-lg cursor-pointer"
              >
                {t(language, 'navLogin')}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
