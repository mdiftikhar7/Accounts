import React, { useState } from 'react';
import { 
  CalendarDays, 
  Plus, 
  Lock, 
  Unlock, 
  CheckCircle, 
  AlertCircle,
  ShieldCheck,
  Pencil,
  Trash2,
  AlertTriangle,
  X,
  Check,
  Scale
} from 'lucide-react';
import { FinancialYear } from '../types';
import { formatDateBD, formatBDT } from '../utils/formatters';

interface FinancialYearSetupProps {
  financialYears: FinancialYear[];
  onSaveFYs: (updated: FinancialYear[]) => void;
  onSetActiveFY: (id: string) => void;
}

export const FinancialYearSetup: React.FC<FinancialYearSetupProps> = ({
  financialYears,
  onSaveFYs,
  onSetActiveFY,
}) => {
  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFY, setEditingFY] = useState<FinancialYear | null>(null);
  const [deletingFY, setDeletingFY] = useState<FinancialYear | null>(null);
  const [lockingFY, setLockingFY] = useState<FinancialYear | null>(null);

  // Form states for Add
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2027-06-30');
  const [retainedEarningsInput, setRetainedEarningsInput] = useState('');
  const [error, setError] = useState('');

  // Form states for Edit
  const [editName, setEditName] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editRetainedEarnings, setEditRetainedEarnings] = useState('');
  const [editReResetAuto, setEditReResetAuto] = useState(false);
  const [editIsCurrent, setEditIsCurrent] = useState(false);
  const [editIsLocked, setEditIsLocked] = useState(false);
  const [editError, setEditError] = useState('');

  // Inline Forwarded Retained Earnings editor state
  const [inlineReEditId, setInlineReEditId] = useState<string | null>(null);
  const [inlineReValue, setInlineReValue] = useState('');

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Add Financial Year
  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a fiscal year title.');
      return;
    }
    if (startDate >= endDate) {
      setError('End date must be after start date.');
      return;
    }

    const trimmedRe = retainedEarningsInput.trim();
    let parsedRe: number | undefined = undefined;
    if (trimmedRe !== '') {
      parsedRe = Number(trimmedRe);
      if (!Number.isFinite(parsedRe)) {
        setError('Forwarded Retained Earnings must be a valid number.');
        return;
      }
    }

    const newFY: FinancialYear = {
      id: `fy-${Date.now()}`,
      name: name.trim(),
      startDate,
      endDate,
      isCurrent: financialYears.length === 0,
      isLocked: false,
      ...(typeof parsedRe === 'number'
        ? { retainedEarningsForwarded: parsedRe, isRetainedEarningsManual: true }
        : {}),
    };

    onSaveFYs([...financialYears, newFY]);
    setShowAddModal(false);
    setName('');
    setRetainedEarningsInput('');
    setError('');
    showToast(`Financial Year "${newFY.name}" added successfully.`);
  };

  // Open Edit Modal
  const openEditModal = (fy: FinancialYear) => {
    setEditingFY(fy);
    setEditName(fy.name);
    setEditStartDate(fy.startDate);
    setEditEndDate(fy.endDate);
    setEditRetainedEarnings(
      typeof fy.retainedEarningsForwarded === 'number' ? String(fy.retainedEarningsForwarded) : ''
    );
    setEditReResetAuto(false);
    setEditIsCurrent(fy.isCurrent);
    setEditIsLocked(fy.isLocked);
    setEditError('');
  };

  // Inline edit handlers for Forwarded Retained Earnings
  const startInlineReEdit = (fy: FinancialYear) => {
    setInlineReEditId(fy.id);
    setInlineReValue(
      typeof fy.retainedEarningsForwarded === 'number' ? String(fy.retainedEarningsForwarded) : '0'
    );
  };

  const cancelInlineReEdit = () => {
    setInlineReEditId(null);
    setInlineReValue('');
  };

  const saveInlineReEdit = (fy: FinancialYear) => {
    const trimmed = inlineReValue.trim();
    if (trimmed === '') {
      const updatedList = financialYears.map((item) =>
        item.id === fy.id
          ? { ...item, retainedEarningsForwarded: undefined, isRetainedEarningsManual: false }
          : item
      );
      onSaveFYs(updatedList);
      setInlineReEditId(null);
      setInlineReValue('');
      showToast(`Forwarded Retained Earnings reset to auto-calculate for "${fy.name}".`);
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      showToast('Please enter a valid numeric amount for Forwarded Retained Earnings.');
      return;
    }

    const updatedList = financialYears.map((item) =>
      item.id === fy.id
        ? { ...item, retainedEarningsForwarded: parsed, isRetainedEarningsManual: true }
        : item
    );
    onSaveFYs(updatedList);
    setInlineReEditId(null);
    setInlineReValue('');
    showToast(`Forwarded Retained Earnings updated to ${formatBDT(parsed)} for "${fy.name}".`);
  };

  // Save Edit
  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFY) return;

    if (!editName.trim()) {
      setEditError('Fiscal year title cannot be empty.');
      return;
    }
    if (editStartDate >= editEndDate) {
      setEditError('End date must be chronologically after start date.');
      return;
    }

    const trimmedRe = editRetainedEarnings.trim();
    let nextRe: number | undefined = editingFY.retainedEarningsForwarded;
    let nextManual: boolean | undefined = editingFY.isRetainedEarningsManual;

    if (editReResetAuto || trimmedRe === '') {
      nextRe = undefined;
      nextManual = false;
    } else {
      const parsedRe = Number(trimmedRe);
      if (!Number.isFinite(parsedRe)) {
        setEditError('Forwarded Retained Earnings must be a valid number.');
        return;
      }
      const changedRe = parsedRe !== editingFY.retainedEarningsForwarded;
      nextRe = parsedRe;
      nextManual = changedRe ? true : Boolean(editingFY.isRetainedEarningsManual);
    }

    const updatedList = financialYears.map((fy) => {
      if (fy.id === editingFY.id) {
        return {
          ...fy,
          name: editName.trim(),
          startDate: editStartDate,
          endDate: editEndDate,
          isCurrent: editIsCurrent,
          isLocked: editIsLocked,
          retainedEarningsForwarded: nextRe,
          isRetainedEarningsManual: nextManual,
        };
      }
      // If the edited FY is made active, deactivate others
      if (editIsCurrent) {
        return { ...fy, isCurrent: false };
      }
      return fy;
    });

    // Ensure at least one FY remains current
    const hasCurrent = updatedList.some((f) => f.isCurrent);
    if (!hasCurrent && updatedList.length > 0) {
      updatedList[0].isCurrent = true;
    }

    onSaveFYs(updatedList);
    setEditingFY(null);
    showToast(`Financial Year "${editName.trim()}" updated successfully.`);
  };

  // Confirm Delete
  const handleConfirmDelete = () => {
    if (!deletingFY) return;
    if (financialYears.length <= 1) {
      setDeletingFY(null);
      return;
    }

    const isCurrentDeleted = deletingFY.isCurrent;
    const remaining = financialYears.filter((fy) => fy.id !== deletingFY.id);

    // If the active year was deleted, promote the first remaining year to active
    if (isCurrentDeleted && remaining.length > 0) {
      remaining[0].isCurrent = true;
    }

    onSaveFYs(remaining);
    const deletedName = deletingFY.name;
    setDeletingFY(null);
    showToast(`Financial Year "${deletedName}" was deleted.`);
  };

  // Toggle Lock
  const handleToggleLockClick = (fy: FinancialYear) => {
    if (fy.isCurrent && !fy.isLocked) {
      // Show in-UI prompt before locking active book
      setLockingFY(fy);
    } else {
      executeToggleLock(fy.id);
    }
  };

  const executeToggleLock = (id: string) => {
    const updated = financialYears.map((fy) => {
      if (fy.id === id) {
        return { ...fy, isLocked: !fy.isLocked };
      }
      return fy;
    });
    onSaveFYs(updated);
    setLockingFY(null);
    showToast('Financial Year lock status updated.');
  };

  // Apply Bangladesh Fiscal Year preset
  const applyAddPreset = (startYear: number) => {
    const endYear = startYear + 1;
    setName(`FY ${startYear}-${endYear} (01 Jul ${startYear} - 30 Jun ${endYear})`);
    setStartDate(`${startYear}-07-01`);
    setEndDate(`${endYear}-06-30`);
  };

  const applyEditPreset = (startYear: number) => {
    const endYear = startYear + 1;
    setEditName(`FY ${startYear}-${endYear} (01 Jul ${startYear} - 30 Jun ${endYear})`);
    setEditStartDate(`${startYear}-07-01`);
    setEditEndDate(`${endYear}-06-30`);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3 bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center justify-between shadow-md transition-all animate-in fade-in">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 text-emerald-200" />
            <span>{toastMessage}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="p-1 hover:bg-emerald-800 rounded transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            <CalendarDays className="w-5 h-5 text-emerald-600 mr-2" />
            Financial Year Management (অর্থবছর সেটআপ ও পরিচালনা)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Bangladesh standard fiscal year runs from 1st July to 30th June. Add, edit, delete, or lock accounting periods.
          </p>
        </div>

        <button
          onClick={() => {
            setName('');
            setStartDate('2026-07-01');
            setEndDate('2027-06-30');
            setRetainedEarningsInput('');
            setError('');
            setShowAddModal(true);
          }}
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition active:scale-95 shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Financial Year</span>
        </button>
      </div>

      {/* Info notice about Bangladesh standard */}
      <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex items-start space-x-3 text-xs text-emerald-900">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold">Bangladesh Tax Law (Income Tax Act 2023):</span> The universal assessment year for businesses in Bangladesh follows the July to June cycle. Closing historical years locks voucher edits to preserve audit integrity for National Board of Revenue inspections. You can edit dates or delete unneeded fiscal entries at any time.
        </div>
      </div>

      {/* Retained Earnings Roll-Forward Notice */}
      <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-start space-x-3 text-xs text-blue-950">
        <Scale className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold">Automatic Retained Earnings Roll-Forward:</span> Whenever you activate a new financial year, cumulative surplus / net profits from previous financial years are automatically forwarded into the new financial year as opening Retained Earnings and presented exclusively on the <strong>Balance Sheet (উদ্বৃত্তপত্র / Statement of Financial Position)</strong>.
        </div>
      </div>

      {/* Table of Fiscal Years */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Configured Fiscal Periods ({financialYears.length})
          </span>
          <span className="text-[11px] text-slate-500">
            Active book is used for default voucher & billing transactions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Financial Year Name</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">End Date</th>
                <th className="py-3 px-4 text-right">Forwarded Retained Earnings</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Period Lock</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {financialYears.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No financial years configured. Click &ldquo;Add Financial Year&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                financialYears.map((fy) => (
                  <tr key={fy.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      <div className="flex items-center space-x-2">
                        <span>{fy.name}</span>
                        {fy.isCurrent && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {formatDateBD(fy.startDate)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {formatDateBD(fy.endDate)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                      {inlineReEditId === fy.id ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          <input
                            type="number"
                            step="0.01"
                            value={inlineReValue}
                            onChange={(e) => setInlineReValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveInlineReEdit(fy);
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelInlineReEdit();
                              }
                            }}
                            autoFocus
                            className="w-32 text-xs text-right font-mono font-bold text-slate-900 border border-emerald-500 rounded-md px-2 py-1 bg-white focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
                            aria-label="Edit Forwarded Retained Earnings"
                          />
                          <button
                            type="button"
                            onClick={() => saveInlineReEdit(fy)}
                            className="p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded transition"
                            title="Save Forwarded Retained Earnings"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelInlineReEdit}
                            className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded transition"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {typeof fy.retainedEarningsForwarded === 'number' ? (
                            <span>{formatBDT(fy.retainedEarningsForwarded)}</span>
                          ) : (
                            <span className="text-slate-400 font-normal italic text-[11px]">- (On Active)</span>
                          )}
                          <button
                            type="button"
                            onClick={() => startInlineReEdit(fy)}
                            className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 rounded transition"
                            title="Edit Forwarded Retained Earnings"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {fy.isCurrent ? (
                        <span className="inline-flex items-center text-emerald-700 font-semibold text-xs">
                          <CheckCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Active Book
                        </span>
                      ) : (
                        <span className="text-slate-400 font-medium">Inactive</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleLockClick(fy)}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded text-[11px] font-bold border transition ${
                          fy.isLocked
                            ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                        title={fy.isLocked ? "Click to unlock" : "Click to lock period"}
                      >
                        {fy.isLocked ? (
                          <>
                            <Lock className="w-3 h-3 text-rose-600" />
                            <span>Locked (Closed)</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3 h-3 text-emerald-600" />
                            <span>Open (Editable)</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        {!fy.isCurrent && (
                          <button
                            onClick={() => onSetActiveFY(fy.id)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 border border-slate-300 rounded font-semibold text-xs text-slate-700 transition"
                            title="Set as current active accounting year"
                          >
                            Make Active
                          </button>
                        )}

                        {/* Edit Button */}
                        <button
                          onClick={() => openEditModal(fy)}
                          className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded transition"
                          title="Edit Financial Year"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => setDeletingFY(fy)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded transition"
                          title="Delete Financial Year"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <CalendarDays className="w-4 h-4 text-emerald-600 mr-2 shrink-0" />
                <span>Add Financial Year (নতুন অর্থবছর যোগ)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0">
              <div className="px-5 py-4 overflow-y-auto flex-1 space-y-3.5">
                <p className="text-xs text-slate-500">
                  Enter the new accounting fiscal period information. Standard Bangladesh fiscal year runs July to June.
                </p>

                {/* Quick preset selector */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                    Quick BD Fiscal Cycle Presets:
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => applyAddPreset(yr)}
                        className="px-2 py-1.5 text-[11px] bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 border border-slate-200 rounded font-medium transition whitespace-nowrap text-center"
                      >
                        FY {yr}-{yr + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Financial Year Name / Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. FY 2026-2027 (01 Jul 2026 - 30 Jun 2027)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date (শুরুর তারিখ) *
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date (শেষ তারিখ) *
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Forwarded Retained Earnings (৳) <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Leave blank to auto-calculate on activation"
                    value={retainedEarningsInput}
                    onChange={(e) => setRetainedEarningsInput(e.target.value)}
                    className="w-full text-xs font-mono font-semibold border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center space-x-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-2 px-5 py-3 border-t border-slate-100 bg-slate-50/70 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition shadow-xs"
                >
                  Save Period
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingFY && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <Pencil className="w-4 h-4 text-emerald-600 mr-2 shrink-0" />
                <span>Edit Financial Year (অর্থবছর সংশোধন)</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingFY(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="flex flex-col flex-1 min-h-0">
              <div className="px-5 py-4 overflow-y-auto flex-1 space-y-3.5">
                <p className="text-xs text-slate-500">
                  Modify the fiscal title, date boundaries, active status, or audit lock.
                </p>

                {/* Quick preset selector */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                    Quick Reset to BD Fiscal Cycle:
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => applyEditPreset(yr)}
                        className="px-2 py-1.5 text-[11px] bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 border border-slate-200 rounded font-medium transition whitespace-nowrap text-center"
                      >
                        FY {yr}-{yr + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Financial Year Name / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-semibold text-slate-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date (শুরুর তারিখ) *
                    </label>
                    <input
                      type="date"
                      required
                      value={editStartDate}
                      onChange={(e) => setEditStartDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date (শেষ তারিখ) *
                    </label>
                    <input
                      type="date"
                      required
                      value={editEndDate}
                      onChange={(e) => setEditEndDate(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Forwarded Retained Earnings (৳)
                    </label>
                    {(editRetainedEarnings !== '' || editingFY.isRetainedEarningsManual) && !editReResetAuto && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditRetainedEarnings('');
                          setEditReResetAuto(true);
                        }}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        Reset to Auto-Calculate
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Auto-calculated if left blank"
                    value={editRetainedEarnings}
                    onChange={(e) => {
                      setEditRetainedEarnings(e.target.value);
                      setEditReResetAuto(false);
                    }}
                    className="w-full text-xs font-mono font-bold text-emerald-800 border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {editReResetAuto || editRetainedEarnings.trim() === ''
                      ? 'Will automatically calculate cumulative retained earnings from prior periods.'
                      : 'Updating this amount updates Forwarded Retained Earnings on the Balance Sheet (excluded from Trial Balance).'}
                  </p>
                </div>

                {/* Status toggles */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <label className="flex items-center space-x-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsCurrent}
                      onChange={(e) => setEditIsCurrent(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                    />
                    <span>Set as Active Financial Year (বর্তমান সক্রিয় অর্থবছর)</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsLocked}
                      onChange={(e) => setEditIsLocked(e.target.checked)}
                      className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                    />
                    <span className="flex items-center text-slate-700">
                      <Lock className="w-3.5 h-3.5 text-rose-500 mr-1 shrink-0" />
                      <span>Lock Period (অডিট বন্ধ - ভাউচার বা বিল সম্পাদনা নিষ্ক্রিয়)</span>
                    </span>
                  </label>
                </div>

                {editError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center space-x-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-2 px-5 py-3 border-t border-slate-100 bg-slate-50/70 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingFY(null)}
                  className="px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition shadow-xs flex items-center space-x-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Update Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingFY && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-rose-700 flex items-center">
                <Trash2 className="w-4 h-4 text-rose-600 mr-2" />
                Delete Financial Year (অর্থবছর মুছে ফেলুন)
              </h3>
              <button
                onClick={() => setDeletingFY(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {financialYears.length <= 1 ? (
              <div className="my-4 space-y-3">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start space-x-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Cannot Delete Sole Financial Year:</span> FinTrix requires at least one active financial year to maintain accounting ledgers, vouchers, and trial balances. Add another financial year before deleting this one.
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDeletingFY(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition"
                  >
                    Got It
                  </button>
                </div>
              </div>
            ) : (
              <div className="my-4 space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete <span className="font-bold text-slate-900">{deletingFY.name}</span> ({formatDateBD(deletingFY.startDate)} to {formatDateBD(deletingFY.endDate)})?
                </p>

                {deletingFY.isCurrent && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start space-x-2 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Note:</span> This is currently the active accounting book. Deleting it will automatically switch the active period to another configured financial year.
                    </div>
                  </div>
                )}

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDeletingFY(null)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Period Lock Modal (replacing window.confirm) */}
      {lockingFY && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center">
                <Lock className="w-4 h-4 text-rose-600 mr-2" />
                Lock Active Financial Year
              </h3>
              <button
                onClick={() => setLockingFY(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 my-4 leading-relaxed">
              Locking the active Financial Year (<span className="font-bold text-slate-900">{lockingFY.name}</span>) will close this period and protect it against accidental edits. All vouchers and sales/purchase invoices in this period will become read-only.
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setLockingFY(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeToggleLock(lockingFY.id)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center space-x-1"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Confirm Lock</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
