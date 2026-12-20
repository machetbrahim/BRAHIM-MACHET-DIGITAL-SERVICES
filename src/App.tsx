import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRoute, Header } from './components/Header';
import { PublicHome } from './components/PublicHome';
import { ServiceCatalog } from './components/ServiceCatalog';
import { OrderRequestForm } from './components/OrderRequestForm';
import { ClientPortal } from './components/ClientPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { TeamWorkspace } from './components/TeamWorkspace';
import { AuthGate } from './components/AuthGate';
import { ServiceItem } from './types/domain';

function AppShell() {
  const { authReady, firebaseUser, isAdmin, isTeamMember } = useAuth();
  const [route, setRoute] = useState<AppRoute>('home');
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>(undefined);
  const [focusedOrderId, setFocusedOrderId] = useState<string | undefined>(undefined);

  const navigate = (next: AppRoute, serviceId?: string) => {
    if (serviceId) setSelectedServiceId(serviceId);
    if (next !== 'client-orders' && next !== 'admin') {
      setFocusedOrderId(undefined);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openOrderFromNotification = (orderId: string, channel: 'client' | 'admin') => {
    setFocusedOrderId(orderId);
    setRoute(channel === 'admin' ? 'admin' : 'client-orders');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center">
        <p className="font-display-agency text-xl text-[#0F2038] tracking-tight">
          Brahim Machet
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#0F2038]">
      <Header route={route} onNavigate={navigate} onOpenOrder={openOrderFromNotification} />

      {route === 'home' && <PublicHome onNavigate={navigate} />}

      {route === 'services' && (
        <ServiceCatalog
          onSelectService={(svc: ServiceItem) => navigate('request', svc.id)}
        />
      )}

      {route === 'request' && (
        <OrderRequestForm
          initialServiceId={selectedServiceId}
          onSubmitted={(orderId) => {
            setFocusedOrderId(orderId);
            navigate('client-orders');
          }}
        />
      )}

      {route === 'login' && (
        firebaseUser ? (
          isAdmin ? (
            <AdminDashboard />
          ) : isTeamMember ? (
            <TeamWorkspace />
          ) : (
            <ClientPortal onNavigate={navigate} initialTab="overview" />
          )
        ) : (
          <AuthGate
            onComplete={() =>
              navigate(isAdmin ? 'admin' : isTeamMember ? 'team' : 'client-dashboard')
            }
          />
        )
      )}

      {route === 'client-dashboard' && (
        <ClientPortal onNavigate={navigate} initialTab="overview" />
      )}
      {route === 'client-orders' && (
        <ClientPortal onNavigate={navigate} initialTab="orders" initialOrderId={focusedOrderId} />
      )}
      {route === 'client-notifications' && (
        <ClientPortal onNavigate={navigate} initialTab="notifications" />
      )}
      {route === 'client-payments' && (
        <ClientPortal onNavigate={navigate} initialTab="payments" />
      )}
      {route === 'client-profile' && (
        <ClientPortal onNavigate={navigate} initialTab="profile" />
      )}
      {route === 'client-support' && (
        <ClientPortal onNavigate={navigate} initialTab="support" />
      )}

      {route === 'admin' && <AdminDashboard initialTab="today" initialOrderId={focusedOrderId} />}
      {route === 'admin-notifications' && <AdminDashboard initialTab="notifications" />}
      {route === 'team' && <TeamWorkspace />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
