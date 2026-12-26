import React, { useState } from 'react';
import { LogOut, ShieldCheck, User, X, AlertCircle } from 'lucide-react';
import type { AccountProfile } from '../types/aquaculture';

interface AuthModalProps {
  open: boolean;
  initialPortal?: 'customer' | 'dba';
  account: AccountProfile | null;
  authLoading: boolean;
  authError: string | null;
  onClose: () => void;
  onSignIn: (portal: 'customer' | 'dba') => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialPortal = 'customer',
  account,
  authLoading,
  authError,
  onClose,
  onSignIn,
  onSignOut,
}) => {
  const [selectedPortal, setSelectedPortal] = useState<'customer' | 'dba'>(initialPortal);

  React.useEffect(() => {
    if (open) setSelectedPortal(initialPortal);
  }, [open, initialPortal]);

  if (!open) return null;

  const isDbaRequestedWhileCustomer =
    account !== null && selectedPortal === 'dba' && account.role !== 'dba';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Customer and DBA Sign-In"
        className="relative z-10 w-full max-w-md dragon-surface rounded-2xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Account Access
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Sign in with Google for Customer pond access or DBA administration.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Portal selector */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0a100d] border border-emerald-500/20"
          role="tablist"
          aria-label="Login portal"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedPortal === 'customer'}
            onClick={() => setSelectedPortal('customer')}
            className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
              selectedPortal === 'customer'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Customer Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedPortal === 'dba'}
            onClick={() => setSelectedPortal('dba')}
            className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
              selectedPortal === 'dba'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            DBA Login
          </button>
        </div>

        {/* Portal permissions description */}
        <div className="rounded-lg bg-[#0d1613] border border-white/[0.06] p-3.5 text-xs text-slate-300 space-y-1.5">
          {selectedPortal === 'customer' ? (
            <>
              <div className="font-semibold text-emerald-300">Customer Access</div>
              <p className="text-slate-400 leading-relaxed">
                Access archived sensor readings, save and manage your personal pond snapshots, and download CSV, Excel, JSON, or printable PDF reports.
              </p>
            </>
          ) : (
            <>
              <div className="font-semibold text-cyan-300">DBA Administration</div>
              <p className="text-slate-400 leading-relaxed">
                Manage Customer and DBA account roles, inspect all operator snapshots, view record counts across tables, and prune old or faulted readings.
              </p>
            </>
          )}
        </div>

        {authError && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {isDbaRequestedWhileCustomer && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2.5 text-xs text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Signed in as Customer ({account.email}). DBA access must be granted by an existing DBA administrator.
            </span>
          </div>
        )}

        {account ? (
          <div className="space-y-3 pt-1">
            <div className="rounded-lg border border-emerald-500/20 bg-[#0b120f] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {account.displayName || account.email}
                </div>
                <div className="text-[11px] text-slate-400 truncate font-mono">
                  {account.email}
                </div>
              </div>
              <span
                className={`text-[11px] font-mono font-semibold uppercase whitespace-nowrap ${
                  account.role === 'dba' ? 'text-cyan-300' : 'text-emerald-400'
                }`}
              >
                {account.role}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a]"
              >
                Continue
              </button>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-medium bg-[#111a16] border border-white/10 text-slate-300 hover:text-rose-300 hover:border-rose-500/30"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={authLoading}
            onClick={() => onSignIn(selectedPortal)}
            className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 ${
              selectedPortal === 'dba'
                ? 'bg-cyan-500 hover:bg-cyan-400 text-[#031318]'
                : 'bg-emerald-500 hover:bg-emerald-400 text-[#04120a]'
            }`}
          >
            {selectedPortal === 'dba' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <User className="w-4 h-4" />
            )}
            {authLoading
              ? 'Signing in...'
              : selectedPortal === 'dba'
                ? 'Continue as DBA with Google'
                : 'Continue as Customer with Google'}
          </button>
        )}
      </div>
    </div>
  );
};
