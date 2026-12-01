import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Link, useLocation, useSearchParams } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LogIn } from 'lucide-react';
import { Landing } from './pages/Landing';
import { DesignPreview } from './pages/DesignPreview';
import Login from './pages/Login';
import Register from './pages/Register';
import { AppHeader } from './components/layout/AppHeader';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { useAppStore } from './store/useAppStore';
import { UserRole } from './api/types';

const Console = lazy(() => import('./pages/Console').then((m) => ({ default: m.Console })));

const Fleet = lazy(() => import('./pages/Fleet'));
const FieldReport = lazy(() => import('./pages/FieldReport'));
const AboutModel = lazy(() => import('./pages/AboutModel'));
const DriverHUD = lazy(() => import('./pages/DriverHUD'));
const AdminMode = lazy(() => import('./pages/AdminMode'));
const DriverRegister = lazy(() => import('./pages/DriverRegister'));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-night-950">
    <span className="font-mono text-mist-300 text-sm animate-pulse">Loading…</span>
  </div>
);

const AccessDeniedView: React.FC<{ userRole: UserRole; allowedRoles: UserRole[] }> = ({
  userRole,
  allowedRoles,
}) => {
  const { theme } = useAppStore();
  const isDark = theme === 'dark';
  const portalHome = userRole === 'admin' ? '/admin' : '/driver';
  const needsAdmin = allowedRoles.includes('admin') && userRole === 'driver';

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12 pb-24 sm:pb-12">
        <div
          role="alert"
          className={`w-full max-w-md rounded-panel border p-6 sm:p-7 space-y-5 ${
            isDark
              ? 'bg-night-900 border-risk-blocked/40 text-white'
              : 'bg-white border-risk-blocked/35 text-ink-900 shadow-sm'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-card bg-risk-blocked/15 text-risk-blocked flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wider font-semibold text-risk-blocked">
                403 · Access Denied
              </p>
              <h1 className="font-display font-bold text-xl">
                {needsAdmin ? 'Admin Portal Restricted' : 'Wrong Portal Role'}
              </h1>
            </div>
          </div>

          <p className={`text-sm leading-relaxed ${isDark ? 'text-mist-300' : 'text-ink-900/75'}`}>
            You are currently signed in with the <strong className="uppercase">{userRole}</strong> role.{' '}
            {needsAdmin
              ? 'Only a verified Admin account can access Admin pages and fleet controls.'
              : 'This page is restricted to Driver accounts.'}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              to={portalHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{userRole === 'admin' ? 'Back to Admin Portal' : 'Back to Driver Portal'}</span>
            </Link>
            {needsAdmin && (
              <Link
                to="/login?role=admin"
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-card border text-xs font-semibold transition-colors ${
                  isDark
                    ? 'border-white/15 hover:bg-white/10 text-white'
                    : 'border-ink-900/20 hover:bg-ink-900/5 text-ink-900'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 text-chakra-500" />
                <span>Admin Sign-In</span>
              </Link>
            )}
          </div>
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
};

interface GuardProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
}

const RequireAuth: React.FC<GuardProps> = ({ children, allowedRoles }) => {
  const { authUser, authToken, authHydrated } = useAppStore();
  const location = useLocation();

  if (!authHydrated) {
    return <PageLoader />;
  }

  if (!authUser || !authToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(authUser.role)) {
    return <AccessDeniedView userRole={authUser.role} allowedRoles={allowedRoles} />;
  }

  return children;
};

const AuthEntryGuard: React.FC<{ children: React.ReactElement; defaultRole?: UserRole }> = ({
  children,
  defaultRole,
}) => {
  const { authUser, authToken, authHydrated } = useAppStore();
  const [searchParams] = useSearchParams();

  if (!authHydrated) {
    return <PageLoader />;
  }

  const requestedRole: UserRole =
    defaultRole || (searchParams.get('role') === 'admin' ? 'admin' : 'driver');

  if (authUser && authToken) {
    if (authUser.role === 'driver' && requestedRole === 'admin') {
      return children;
    }
    return <Navigate to={authUser.role === 'admin' ? '/admin' : '/driver'} replace />;
  }

  return children;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/login"
        element={
          <AuthEntryGuard>
            <Login />
          </AuthEntryGuard>
        }
      />
      <Route
        path="/register"
        element={
          <AuthEntryGuard>
            <Register />
          </AuthEntryGuard>
        }
      />
      <Route
        path="/register/admin"
        element={
          <AuthEntryGuard defaultRole="admin">
            <Register defaultRole="admin" />
          </AuthEntryGuard>
        }
      />
      <Route
        path="/console"
        element={
          <RequireAuth allowedRoles={['driver', 'admin']}>
            <Suspense fallback={<PageLoader />}>
              <Console />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route path="/design" element={<DesignPreview />} />
      <Route
        path="/fleet"
        element={
          <RequireAuth allowedRoles={['admin']}>
            <Suspense fallback={<PageLoader />}>
              <Fleet />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/report"
        element={
          <RequireAuth allowedRoles={['driver', 'admin']}>
            <Suspense fallback={<PageLoader />}>
              <FieldReport />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/about-model"
        element={
          <Suspense fallback={<PageLoader />}>
            <AboutModel />
          </Suspense>
        }
      />
      <Route
        path="/driver"
        element={
          <RequireAuth allowedRoles={['driver']}>
            <Suspense fallback={<PageLoader />}>
              <DriverHUD />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/driver/kyc"
        element={
          <RequireAuth allowedRoles={['driver']}>
            <Suspense fallback={<PageLoader />}>
              <DriverRegister />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAuth allowedRoles={['admin']}>
            <Suspense fallback={<PageLoader />}>
              <AdminMode />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
