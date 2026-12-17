import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { FinTrixLogo } from './FinTrixLogo';

interface LoginScreenProps {
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithCredentials: (identifier: string, password: string) => Promise<void>;
  onBootstrapInitialAdmin: (payload: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<void>;
  onRequestPasswordReset: (identifier: string, note?: string) => Promise<string>;
  signingIn: boolean;
  needsInitialSetup: boolean;
  authError: string | null;
  onDismissError: () => void;
}

type LoginViewMode = 'login' | 'forgot' | 'setup';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSignInWithGoogle,
  onSignInWithCredentials,
  onBootstrapInitialAdmin,
  onRequestPasswordReset,
  signingIn,
  needsInitialSetup,
  authError,
  onDismissError,
}) => {
  const [viewMode, setViewMode] = useState<LoginViewMode>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Initial admin setup state
  const [setupDisplayName, setSetupDisplayName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  useEffect(() => {
    if (!needsInitialSetup && viewMode === 'setup') {
      setViewMode('login');
    }
  }, [needsInitialSetup, viewMode]);

  const switchMode = (nextMode: LoginViewMode) => {
    setViewMode(nextMode);
    setLocalError(null);
    setResetSuccessMessage(null);
    onDismissError();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onDismissError();

    if (!identifier.trim() || !password) {
      setLocalError('Please enter your username (or email) and password.');
      return;
    }

    try {
      await onSignInWithCredentials(identifier.trim(), password);
    } catch {
      // Error surfaced via authError from AuthContext
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSuccessMessage(null);
    onDismissError();

    if (!resetIdentifier.trim()) {
      setLocalError('Please enter your registered username or email.');
      return;
    }

    setResetSubmitting(true);
    try {
      const msg = await onRequestPasswordReset(resetIdentifier.trim(), resetNote.trim());
      setResetSuccessMessage(msg);
      setResetNote('');
    } catch (err) {
      setLocalError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to submit password reset request.'
      );
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onDismissError();

    if (!setupUsername.trim() || !setupEmail.trim() || !setupPassword) {
      setLocalError('Username, email, and password are required.');
      return;
    }
    if (setupPassword.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setLocalError('Password and confirmation do not match.');
      return;
    }

    try {
      await onBootstrapInitialAdmin({
        username: setupUsername.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
        displayName: setupDisplayName.trim() || setupUsername.trim(),
      });
    } catch {
      // Error surfaced via authError
    }
  };

  const activeError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans text-slate-900">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-xl border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & ERP Overview Column */}
        <div className="lg:col-span-6 bg-[#0b1220] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
          <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-7">
            <FinTrixLogo
              size="lg"
              variant="light"
              subtitleText="Enterprise Accounting • Bangladesh Standard"
            />

            <div className="space-y-3 max-w-md">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                Double-Entry Accounting &amp; NBR Compliance ERP
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Manage general ledgers, Mushak 6.3 VAT invoicing, bank reconciliations, and role-governed user access from one unified portal.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>General Ledger</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Multi-layer chart of accounts, vouchers &amp; financial year roll-forward.
                </p>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <span>Mushak 6.3 Billing</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Sales invoices, purchase bills &amp; automated journal entries.
                </p>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Bank Reconciliation</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Track cleared entries, closing variances &amp; petty cash in BDT.
                </p>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>RBAC Access Control</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Role-based permissions for Super Admin, Accountant, Billing &amp; Auditor.
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>FinTrix-Accounts Management System</span>
            <span>IFRS &amp; NBR Standards</span>
          </div>
        </div>

        {/* Right Authentication Column */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center bg-white">
          <div className="w-full max-w-md mx-auto space-y-5">
            {/* Optional First-Run Admin Switcher */}
            {needsInitialSetup && viewMode !== 'forgot' && (
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-lg transition cursor-pointer ${
                    viewMode === 'login'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('setup')}
                  className={`py-2 rounded-lg transition cursor-pointer ${
                    viewMode === 'setup'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  First-Time Admin Setup
                </button>
              </div>
            )}

            {/* Header */}
            {viewMode === 'login' && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                  Authorized Workspace Access
                </span>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Sign in to FinTrix-Accounts Management System
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Enter your username and password, or continue using your Gmail account.
                </p>
              </div>
            )}

            {viewMode === 'forgot' && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Forgot Password
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Submit a password reset request to your workspace Administrator, or sign in directly via Gmail if linked.
                </p>
              </div>
            )}

            {viewMode === 'setup' && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                  Initial Workspace Setup
                </span>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Create Super Admin Account
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Set up your initial administrator username and password to manage roles and users.
                </p>
              </div>
            )}

            {/* Alert Messages */}
            {activeError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{activeError}</div>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    onDismissError();
                  }}
                  className="text-rose-500 hover:text-rose-700 font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {resetSuccessMessage && (
              <div
                role="status"
                className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{resetSuccessMessage}</div>
              </div>
            )}

            {/* VIEW 1: USERNAME / PASSWORD + LOGIN WITH GMAIL */}
            {viewMode === 'login' && (
              <div className="space-y-5">
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      User Name or Email
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Enter username or email"
                        disabled={signingIn}
                        className="w-full h-11 pl-10 pr-3.5 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetIdentifier(identifier);
                          switchMode('forgot');
                        }}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        disabled={signingIn}
                        className="w-full h-11 pl-10 pr-11 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn}
                    className="w-full h-11 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-65 text-white font-semibold text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    {signingIn ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <span>Sign In</span>
                    )}
                  </button>
                </form>

                {/* Divider */}
                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Or Login With
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                {/* Login with Gmail */}
                <button
                  type="button"
                  onClick={onSignInWithGoogle}
                  disabled={signingIn}
                  className="w-full h-11 px-5 bg-[#0b1220] hover:bg-slate-800 disabled:opacity-65 text-white font-semibold text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-3 cursor-pointer active:scale-[0.99]"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                      <span>Connecting Gmail...</span>
                    </>
                  ) : (
                    <>
                      <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                      </span>
                      <span>Login with Gmail</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* VIEW 2: FORGOT PASSWORD */}
            {viewMode === 'forgot' && (
              <div className="space-y-5">
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reset-identifier"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      User Name or Registered Email
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-identifier"
                        type="text"
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="Enter username or email"
                        disabled={resetSubmitting}
                        className="w-full h-11 pl-10 pr-3.5 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-note"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Note for Administrator (Optional)
                    </label>
                    <textarea
                      id="reset-note"
                      rows={2}
                      value={resetNote}
                      onChange={(e) => setResetNote(e.target.value)}
                      placeholder="e.g. Please issue a temporary password for Accounts Desk"
                      disabled={resetSubmitting}
                      className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 bg-white resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="w-full h-11 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-65 text-white font-semibold text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {resetSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Submitting Request...</span>
                      </>
                    ) : (
                      <span>Submit Password Reset Request</span>
                    )}
                  </button>
                </form>

                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <p className="text-[11px] text-slate-500">
                    If your account has Gmail enabled, you can sign in immediately without waiting:
                  </p>
                  <button
                    type="button"
                    onClick={onSignInWithGoogle}
                    disabled={signingIn}
                    className="w-full h-10 px-4 bg-[#0b1220] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                    </span>
                    <span>Login with Gmail</span>
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 3: FIRST-TIME ADMIN SETUP */}
            {viewMode === 'setup' && (
              <form onSubmit={handleSetupSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={setupDisplayName}
                      onChange={(e) => setSetupDisplayName(e.target.value)}
                      placeholder="e.g. Chief Admin"
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Username *
                    </label>
                    <input
                      type="text"
                      value={setupUsername}
                      onChange={(e) => setSetupUsername(e.target.value)}
                      placeholder="e.g. admin"
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="admin@company.com"
                    className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      value={setupConfirmPassword}
                      onChange={(e) => setSetupConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full h-11 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-65 text-white font-semibold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Admin...</span>
                    </>
                  ) : (
                    <span>Create Super Admin &amp; Enter</span>
                  )}
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
              Protected by FinTrix Role-Based Access Control. Contact your system administrator to request an account or change module permissions.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
