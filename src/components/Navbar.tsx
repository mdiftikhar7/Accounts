import React, { useState } from 'react';
import { 
  Building2, 
  Calendar, 
  PlusCircle, 
  Download, 
  Upload, 
  RotateCcw, 
  Printer, 
  CheckCircle2, 
  Globe,
  LogOut,
  KeyRound,
  Shield,
  Loader2,
  X
} from 'lucide-react';
import { CompanyProfile, FinancialYear } from '../types';
import { FinTrixLogo } from './FinTrixLogo';

interface NavbarProps {
  company: CompanyProfile;
  financialYears: FinancialYear[];
  activeFY: FinancialYear | undefined;
  onSelectFY: (id: string) => void;
  onOpenNewVoucher: () => void;
  onOpenNewInvoice: () => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
  onResetDemo: () => void;
  currentTab: string;
  userName?: string | null;
  userUsername?: string | null;
  userEmail?: string | null;
  userPhotoUrl?: string | null;
  userRoleName?: string | null;
  hasLocalPassword?: boolean;
  canManageFY?: boolean;
  canCreateVoucher?: boolean;
  canCreateInvoice?: boolean;
  canManageCompany?: boolean;
  canManageRbac?: boolean;
  onOpenUserAccess?: () => void;
  onChangeOwnPassword?: (payload: {
    currentPassword?: string;
    newPassword: string;
    username?: string;
  }) => Promise<void>;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  company,
  financialYears,
  activeFY,
  onSelectFY,
  onExportBackup,
  onImportBackup,
  onResetDemo,
  userName,
  userUsername,
  userEmail,
  userPhotoUrl,
  userRoleName,
  hasLocalPassword = false,
  canManageFY = true,
  canManageCompany = true,
  canManageRbac = false,
  onOpenUserAccess,
  onChangeOwnPassword,
  onSignOut,
}) => {
  const [showImportModal, setShowImportModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState('');

  const [pwdUsername, setPwdUsername] = useState(userUsername || '');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleImportSubmit = () => {
    if (!importJson.trim()) {
      setImportError('Please paste valid JSON backup data.');
      return;
    }
    try {
      JSON.parse(importJson);
      onImportBackup(importJson);
      setShowImportModal(false);
      setImportJson('');
      setImportError('');
    } catch {
      setImportError('Invalid JSON format. Please verify your backup file.');
    }
  };

  return (
    <>
      <header className="no-print bg-[#0b1220] border-b border-white/10 text-white sticky top-0 z-40">
        <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo & Company Name */}
          <div className="flex items-center gap-3.5 min-w-0 overflow-hidden">
            <FinTrixLogo
              size="md"
              variant="light"
              className="shrink-0"
              subtitleText={`${company.businessFormat.charAt(0).toUpperCase() + company.businessFormat.slice(1)} Format`}
            />
            <div className="hidden 2xl:block h-7 w-px bg-white/10 shrink-0" />
            <div className="hidden 2xl:flex flex-col justify-center min-w-0 overflow-hidden max-w-[180px]">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 leading-none mb-1 truncate">
                Entity
              </span>
              <p className="text-xs text-slate-100 font-semibold truncate leading-tight">
                {company.companyName}
              </p>
            </div>
          </div>

          {/* Right Action Bar */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Financial Year Selector */}
            <div className="hidden md:flex items-center h-9 bg-white/5 hover:border-white/25 rounded-lg px-3 border border-white/15 text-xs text-slate-300 transition-colors whitespace-nowrap shrink-0">
              <Calendar className="w-3.5 h-3.5 text-emerald-400 mr-1.5 shrink-0" />
              <span className="text-slate-400 mr-1 font-medium">FY:</span>
              <select
                aria-label="Active Financial Year"
                value={activeFY?.id || ''}
                disabled={!canManageFY}
                onChange={(e) => onSelectFY(e.target.value)}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1 disabled:opacity-75 disabled:cursor-default"
              >
                {financialYears.map((fy) => (
                  <option key={fy.id} value={fy.id} className="bg-[#0b1220] text-slate-100">
                    {fy.name} {fy.isCurrent ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Export / Import & Reset controls */}
            {canManageCompany && (
              <>
                <div className="hidden md:block h-5 w-px bg-white/10 shrink-0" />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onExportBackup}
                    title="Download JSON Backup"
                    className="h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    title="Restore from JSON Backup"
                    className="h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    title="Reset to Demo Data"
                    className="h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {onSignOut && (
              <>
                <div className="h-5 w-px bg-white/10 shrink-0" />
                <div className="flex items-center gap-2 shrink-0">
                  {canManageRbac && onOpenUserAccess && (
                    <button
                      type="button"
                      onClick={onOpenUserAccess}
                      title="User Access & RBAC Control"
                      className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>RBAC</span>
                    </button>
                  )}

                  <div
                    className="hidden lg:flex items-center gap-2.5 max-w-[210px] pl-0.5"
                    title={`${userEmail || userName || 'Signed in user'}${userRoleName ? ` · ${userRoleName}` : ''}`}
                  >
                    {userPhotoUrl ? (
                      <img
                        src={userPhotoUrl}
                        alt={userName || 'Account avatar'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full border border-emerald-400/40 object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-600/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-center shrink-0">
                        {(userName || userEmail || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex flex-col justify-center">
                      <span className="text-xs font-semibold text-slate-100 truncate block leading-tight">
                        {userName || userUsername || userEmail || 'Account'}
                      </span>
                      {userRoleName && (
                        <span className="text-[10px] font-medium text-emerald-300 truncate block leading-tight mt-0.5">
                          {userRoleName}
                        </span>
                      )}
                    </div>
                  </div>

                  {onChangeOwnPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setPwdUsername(userUsername || '');
                        setCurrentPwd('');
                        setNewPwd('');
                        setConfirmPwd('');
                        setPwdError('');
                        setPwdSuccess('');
                        setShowPasswordModal(true);
                      }}
                      title="Set or Change Username & Password"
                      className="h-9 w-9 inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 rounded-lg transition cursor-pointer shrink-0"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onSignOut}
                    title="Sign out"
                    className="h-9 inline-flex items-center gap-1.5 px-3 bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-slate-200 hover:text-rose-200 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">Sign Out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center text-rose-600">
              <RotateCcw className="w-5 h-5 mr-2" />
              Reset to Demo Data
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to load default Bangladesh demo vouchers, invoices, and chart of accounts? Any unsaved changes in current transactions will be overwritten.
            </p>
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetModal(false);
                  onResetDemo();
                }}
                className="px-3.5 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-500 transition shadow-xs"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Backup Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center">
              <Upload className="w-5 h-5 text-emerald-600 mr-2" />
              Restore Accounting Backup
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              Paste your exported JSON data below to restore accounts, vouchers, invoices, and master records.
            </p>

            <textarea
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Paste JSON backup text here..."
              rows={8}
              className="w-full border border-slate-300 rounded-lg p-3 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 mb-2"
            />

            {importError && (
              <p className="text-xs text-rose-600 font-semibold mb-3">{importError}</p>
            )}

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setImportError('');
                }}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-500 transition shadow"
              >
                Restore Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Self-Service Username & Password Modal */}
      {showPasswordModal && onChangeOwnPassword && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <span>{hasLocalPassword ? 'Change Password' : 'Set Username & Password'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Configure a local username and password to sign in alongside Gmail authentication.
            </p>

            {pwdError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">
                {pwdError}
              </div>
            )}
            {pwdSuccess && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800">
                {pwdSuccess}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPwdError('');
                setPwdSuccess('');
                if (newPwd.length < 6) {
                  setPwdError('New password must be at least 6 characters.');
                  return;
                }
                if (newPwd !== confirmPwd) {
                  setPwdError('New password and confirmation do not match.');
                  return;
                }
                setSavingPwd(true);
                try {
                  await onChangeOwnPassword({
                    currentPassword: hasLocalPassword ? currentPwd : undefined,
                    newPassword: newPwd,
                    username: pwdUsername.trim() || undefined,
                  });
                  setPwdSuccess('Credentials updated successfully.');
                  setCurrentPwd('');
                  setNewPwd('');
                  setConfirmPwd('');
                } catch (err) {
                  setPwdError(
                    err instanceof Error && err.message
                      ? err.message
                      : 'Unable to update credentials.'
                  );
                } finally {
                  setSavingPwd(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={pwdUsername}
                  onChange={(e) => setPwdUsername(e.target.value)}
                  placeholder="e.g. admin"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              {hasLocalPassword && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingPwd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Credentials</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
