import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Shield,
  Truck,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  LogIn,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { ActiveDriverBanner } from '../components/auth/ActiveDriverBanner';
import { useAppStore } from '../store/useAppStore';
import { apiClient, SarathiApiError } from '../api/client';
import { UserRole } from '../api/types';

export default function Login() {
  const { theme, authUser, setAuthSession, logout, authNotice, setAuthNotice } = useAppStore();
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const paramRole = searchParams.get('role');
  const initialRole: UserRole = paramRole === 'admin' ? 'admin' : 'driver';
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (paramRole === 'admin' || paramRole === 'driver') {
      setRoleTab(paramRole);
      setErrorMsg(null);
    }
  }, [paramRole]);

  const fromPath = (location.state as { from?: string } | null)?.from;

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRoleTab(nextRole);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAuthNotice(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await apiClient.login({
        email: email.trim(),
        password,
        expected_role: roleTab,
      });
      setAuthSession(session);
      const fallbackHome = session.user.role === 'admin' ? '/admin' : '/driver';
      const target =
        fromPath &&
        ((session.user.role === 'admin' && !fromPath.startsWith('/driver')) ||
          (session.user.role === 'driver' &&
            !fromPath.startsWith('/admin') &&
            !fromPath.startsWith('/fleet')))
          ? fromPath
          : fallbackHome;
      navigate(target, { replace: true });
    } catch (err) {
      if (err instanceof SarathiApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cardSurface = isDark
    ? 'bg-night-900 border-white/12 text-white'
    : 'bg-white border-ink-900/12 text-ink-900 shadow-sm';

  const inputSurface = isDark
    ? 'bg-night-950 border-white/15 text-white placeholder:text-mist-300/60'
    : 'bg-paper-50 border-ink-900/15 text-ink-900 placeholder:text-ink-900/45';

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-10 pb-24 sm:pb-12">
        <div className={`w-full max-w-md rounded-panel border p-6 sm:p-7 space-y-6 ${cardSurface}`}>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-pill bg-saffron-500/15 text-saffron-500 font-mono text-[11px] font-semibold">
              <LogIn className="w-3.5 h-3.5" />
              <span>DISHA PORTAL ACCESS</span>
            </div>
            <h1 className="font-display font-bold text-2xl">Sign in to DISHA</h1>
            <p className={`text-sm ${isDark ? 'text-mist-300' : 'text-ink-900/70'}`}>
              Choose your portal role to continue. Drivers see only their assigned trip; admins manage fleet telemetry.
            </p>
          </div>

          {authNotice && (
            <div className="flex items-start gap-2.5 p-3 rounded-card border border-risk-high/40 bg-risk-high/10 text-xs">
              <AlertCircle className="w-4 h-4 text-risk-high shrink-0 mt-0.5" />
              <span>{authNotice}</span>
            </div>
          )}

          {authUser && authUser.role === 'driver' && (
            <ActiveDriverBanner
              authUser={authUser}
              isDark={isDark}
              description="Drivers cannot enter the Admin portal. Sign out to switch accounts, or authenticate directly with Admin credentials below."
              onSignOut={logout}
            />
          )}

          {/* Role Tabs */}
          <div
            className={`grid grid-cols-2 p-1 rounded-card border ${
              isDark ? 'bg-night-950 border-white/10' : 'bg-paper-50 border-ink-900/10'
            }`}
            role="tablist"
            aria-label="Login portal role"
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'driver'}
              onClick={() => handleRoleSwitch('driver')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-card text-xs font-semibold transition-colors ${
                roleTab === 'driver'
                  ? 'bg-saffron-500 text-always-white'
                  : isDark
                    ? 'text-mist-300 hover:text-white'
                    : 'text-ink-900/70 hover:text-ink-900'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Driver Login</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'admin'}
              onClick={() => handleRoleSwitch('admin')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-card text-xs font-semibold transition-colors ${
                roleTab === 'admin'
                  ? 'bg-chakra-500 text-always-white'
                  : isDark
                    ? 'text-mist-300 hover:text-white'
                    : 'text-ink-900/70 hover:text-ink-900'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Admin Login</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block font-mono text-xs uppercase tracking-wider text-mist-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={roleTab === 'admin' ? 'ops.admin@disha.gov.in' : 'driver@nh6logistics.in'}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 ${inputSurface}`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block font-mono text-xs uppercase tracking-wider text-mist-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 ${inputSurface}`}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-card border border-risk-blocked/40 bg-risk-blocked/10 text-risk-blocked text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-card font-semibold text-sm text-always-white transition-colors disabled:opacity-60 ${
                roleTab === 'admin'
                  ? 'bg-chakra-500 hover:bg-chakra-600'
                  : 'bg-saffron-500 hover:bg-saffron-600'
              }`}
            >
              <span>
                {submitting
                  ? 'Signing in…'
                  : roleTab === 'admin'
                    ? 'Sign In to Admin Portal'
                    : 'Sign In to Driver Portal'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={isDark ? 'text-mist-300' : 'text-ink-900/70'}>
              Need a {roleTab} account?
            </span>
            <Link
              to={roleTab === 'admin' ? '/register/admin' : '/register'}
              className="font-semibold text-saffron-500 hover:underline"
            >
              {roleTab === 'admin' ? 'Register with Admin Invite Code' : 'Create Driver Account'}
            </Link>
          </div>
        </div>
      </main>

      <MobileBottomNav />
    </div>
  );
}
