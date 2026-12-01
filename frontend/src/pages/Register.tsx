import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Truck,
  Shield,
  User,
  Mail,
  Lock,
  KeyRound,
  ArrowRight,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { ActiveDriverBanner } from '../components/auth/ActiveDriverBanner';
import { useAppStore } from '../store/useAppStore';
import { apiClient, SarathiApiError } from '../api/client';
import { UserRole } from '../api/types';

interface RegisterProps {
  defaultRole?: UserRole;
}

export default function Register({ defaultRole }: RegisterProps) {
  const { theme, authUser, logout, setAuthSession } = useAppStore();
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const paramRole = searchParams.get('role');
  const initialRole: UserRole =
    defaultRole || (paramRole === 'admin' ? 'admin' : 'driver');
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const resolved: UserRole = defaultRole || (paramRole === 'admin' ? 'admin' : 'driver');
    setRoleTab(resolved);
    setErrorMsg(null);
  }, [defaultRole, paramRole]);

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRoleTab(nextRole);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setErrorMsg('Please enter your full name, a valid email, and a password of at least 8 characters.');
      return;
    }

    if (roleTab === 'admin' && !inviteCode.trim()) {
      setErrorMsg('Admin registration requires a valid server invite code.');
      return;
    }

    setSubmitting(true);
    try {
      const session =
        roleTab === 'admin'
          ? await apiClient.registerAdminAccount({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
              invite_code: inviteCode.trim(),
            })
          : await apiClient.registerDriverAccount({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
            });

      setAuthSession(session);
      navigate(session.user.role === 'admin' ? '/admin' : '/driver', { replace: true });
    } catch (err) {
      if (err instanceof SarathiApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Registration failed. Please check your details and try again.');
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
              <UserPlus className="w-3.5 h-3.5" />
              <span>DISHA ACCOUNT REGISTRATION</span>
            </div>
            <h1 className="font-display font-bold text-2xl">Create your account</h1>
            <p className={`text-sm ${isDark ? 'text-mist-300' : 'text-ink-900/70'}`}>
              Drivers register directly for the Driver Portal. Admin accounts require an authorization invite code.
            </p>
          </div>

          {authUser && authUser.role === 'driver' && (
            <ActiveDriverBanner
              authUser={authUser}
              isDark={isDark}
              description="Admin registration requires a server invite code and will switch your session only if verified."
              onSignOut={logout}
            />
          )}

          {/* Separate Registration Flows */}
          <div
            className={`grid grid-cols-2 p-1 rounded-card border ${
              isDark ? 'bg-night-950 border-white/10' : 'bg-paper-50 border-ink-900/10'
            }`}
            role="tablist"
            aria-label="Account registration flow"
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
              <span>Driver Signup</span>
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
              <span>Admin Signup</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block font-mono text-xs uppercase tracking-wider text-mist-300">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={roleTab === 'admin' ? 'Control Room Lead' : 'Bikramjit Das'}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 ${inputSurface}`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block font-mono text-xs uppercase tracking-wider text-mist-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={roleTab === 'admin' ? 'ops@disha.gov.in' : 'bikram@nh6logistics.in'}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 ${inputSurface}`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block font-mono text-xs uppercase tracking-wider text-mist-300">
                Password (8+ characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 ${inputSurface}`}
                />
              </div>
            </div>

            {roleTab === 'admin' && (
              <div className="space-y-1.5">
                <label htmlFor="reg-invite" className="block font-mono text-xs uppercase tracking-wider text-chakra-500">
                  Admin Invite Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-chakra-500 absolute left-3.5 top-3.5" />
                  <input
                    id="reg-invite"
                    type="password"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Enter server-issued admin invite code"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-card border text-sm focus:outline-none focus:ring-2 focus:ring-chakra-500 ${inputSurface}`}
                  />
                </div>
                <p className="text-[11px] font-mono text-mist-300">
                  Verified server-side before issuing an Admin session.
                </p>
              </div>
            )}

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
                  ? 'Creating account…'
                  : roleTab === 'admin'
                    ? 'Create Admin Account'
                    : 'Create Driver Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={isDark ? 'text-mist-300' : 'text-ink-900/70'}>Already registered?</span>
            <Link
              to={roleTab === 'admin' ? '/login?role=admin' : '/login'}
              className="font-semibold text-saffron-500 hover:underline"
            >
              Sign in as {roleTab === 'admin' ? 'Admin' : 'Driver'}
            </Link>
          </div>
        </div>
      </main>

      <MobileBottomNav />
    </div>
  );
}
