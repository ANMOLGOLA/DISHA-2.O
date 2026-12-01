import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LogOut } from 'lucide-react';
import { UserPublic } from '../../api/types';

interface ActiveDriverBannerProps {
  authUser: UserPublic;
  isDark: boolean;
  description: string;
  onSignOut: () => Promise<void>;
}

export const ActiveDriverBanner: React.FC<ActiveDriverBannerProps> = ({
  authUser,
  isDark,
  description,
  onSignOut,
}) => {
  const [switchingOut, setSwitchingOut] = useState(false);

  const handleSignOut = async () => {
    setSwitchingOut(true);
    try {
      await onSignOut();
    } finally {
      setSwitchingOut(false);
    }
  };

  return (
    <div
      role="status"
      className={`p-3.5 rounded-card border text-xs space-y-2.5 ${
        isDark
          ? 'bg-saffron-500/10 border-saffron-500/35 text-white'
          : 'bg-amber-50 border-amber-300 text-amber-950'
      }`}
    >
      <div className="space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-wider font-bold text-saffron-500">
          Signed in as Driver · {authUser.full_name}
        </p>
        <p className={isDark ? 'text-mist-300 leading-snug' : 'text-amber-900 leading-snug'}>
          You remain signed in as <strong>{authUser.email}</strong>. {description}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={switchingOut}
          onClick={() => void handleSignOut()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card border text-[11px] font-semibold transition-colors disabled:opacity-60 ${
            isDark
              ? 'bg-night-950 border-white/20 text-white hover:bg-white/10'
              : 'bg-white border-amber-400 text-amber-950 hover:bg-amber-100'
          }`}
        >
          <LogOut className="w-3.5 h-3.5 text-saffron-500" />
          <span>{switchingOut ? 'Signing out…' : 'Sign out & switch account'}</span>
        </button>
        <Link
          to="/driver"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white text-[11px] font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Driver Portal</span>
        </Link>
      </div>
    </div>
  );
};
