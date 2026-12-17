import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, ChevronDown, Download, Eye, Landmark, CheckSquare, Square, FileText, CheckCircle2, AlertTriangle, Loader2, X } from 'lucide-react';
import { BankBranch, AccountHead, Voucher, CompanyProfile, FinancialYear, BankReconciliationStorageState } from '../../types';
import { formatBDT } from '../../utils/formatters';
import { compareLedgerEntryOrder } from '../../utils/accountingEngine';
import { StorageService } from '../../utils/storage';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import { PdfDownloadButton } from '../PdfDownloadButton';
import { ReportPrintButton } from '../ReportPrintButton';

interface BankReconciliationProps {
  company: CompanyProfile;
  banks: BankBranch[];
  accounts: AccountHead[];
  vouchers: Voucher[];
  activeFY?: FinancialYear;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
  onSaveVouchers?: (vouchers: Voucher[]) => void;
  onViewVoucher?: (voucher: Voucher) => void;
  bankReconciliationState?: BankReconciliationStorageState;
  onSaveBankReconciliationState?: (state: BankReconciliationStorageState) => void;
}

interface ReconciliationRow {
  id: string;
  sl: number;
  voucherId: string;
  entryId: string;
  voucherNo: string;
  trnsDt: string;
  rawDate: string;
  name: string;
  note: string;
  cheqNo: string;
  dr: number;
  cr: number;
  balance: number;
  isReconciled: boolean;
  isOpening?: boolean;
  rawVoucher?: Voucher;
}

// Format date as uppercase DD-MMM-YY (e.g. 10-AUG-26) to match the attached reference UI
function formatDateCaps(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const month = months[d.getMonth()];
  const yr = String(d.getFullYear()).slice(-2);
  return `${day}-${month}-${yr}`;
}

export const BankReconciliation: React.FC<BankReconciliationProps> = ({
  company,
  banks,
  accounts,
  vouchers,
  activeFY,
  financialYears = [],
  onSelectFY,
  onSaveVouchers,
  onViewVoucher,
  bankReconciliationState,
  onSaveBankReconciliationState,
}) => {
  // 1. FILTER BANK ACCOUNTS DIRECTLY FROM CHART OF ACCOUNTS
  const bankAccountsFromCOA = useMemo(() => {
    return accounts.filter((a) => {
      const nameLower = a.name.toLowerCase();
      const isBankCode = a.code.startsWith('112') || a.code.startsWith('221');
      const hasBankWord = nameLower.includes('bank') || nameLower.includes('a/c') || nameLower.includes('ac/');
      const notCash = !nameLower.includes('cash in hand') && !nameLower.includes('petty');
      return (a.isBankOrCash && notCash) || isBankCode || (hasBankWord && notCash);
    });
  }, [accounts]);

  // Selected Bank Account Head ID from Chart of Accounts
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    bankAccountsFromCOA[0]?.id || 'acc-1120'
  );

  // Selected Financial Year
  const [selectedFYId, setSelectedFYId] = useState<string>(
    activeFY?.id || financialYears[0]?.id || ''
  );

  // Date range filters (defaulting to current FY or active dates)
  const [fromDate, setFromDate] = useState<string>(
    activeFY?.startDate || '2026-07-01'
  );
  const [toDate, setToDate] = useState<string>(
    activeFY?.endDate || new Date().toISOString().split('T')[0]
  );

  // Report format selection: 'csv' | 'excel' | 'pdf' | 'word'
  const [reportFormat, setReportFormat] = useState<'csv' | 'excel' | 'pdf' | 'word'>('pdf');

  // Bank closing balance (as per actual commercial bank statement)
  const [bankClosingBalance, setBankClosingBalance] = useState<number>(() => {
    const saved =
      (bankReconciliationState ?? StorageService.getBankReconciliationState())
        .closingBalancesByAccount || {};
    const initialId = bankAccountsFromCOA[0]?.id || 'acc-1120';
    return typeof saved[initialId] === 'number' ? saved[initialId] : 0;
  });
  const [hasSavedClosingForAccount, setHasSavedClosingForAccount] = useState<boolean>(() => {
    const saved =
      (bankReconciliationState ?? StorageService.getBankReconciliationState())
        .closingBalancesByAccount || {};
    const initialId = bankAccountsFromCOA[0]?.id || 'acc-1120';
    return typeof saved[initialId] === 'number';
  });

  // Search & status filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [submittedSearch, setSubmittedSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unreconciled' | 'reconciled'>('all');

  // Reconciled rows tracking (loaded from persistent StorageService + Voucher entries)
  const [reconciledMap, setReconciledMap] = useState<Record<string, boolean>>(() => {
    const stored =
      (bankReconciliationState ?? StorageService.getBankReconciliationState())
        .reconciledEntries || {};
    const merged: Record<string, boolean> = { ...stored };
    vouchers.forEach((v) => {
      v.entries.forEach((be) => {
        const rowId = `rec-${v.id}-${be.id}`;
        if (merged[rowId] === undefined && be.isReconciled !== undefined) {
          merged[rowId] = be.isReconciled;
        }
      });
    });
    return merged;
  });

  // Brief visual confirmation when reconciliation checks are saved
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const triggerSavedNotice = (msg: string) => {
    setSavedNotice(msg);
    if (savedTimerRef.current) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(null);
    }, 2500);
  };

  // Actions dropdown menu toggle
  const [showActionsDropdown, setShowActionsDropdown] = useState<boolean>(false);
  const actionsRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target as Node)) {
        setShowActionsDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (activeFY) {
      setSelectedFYId(activeFY.id);
      setFromDate(activeFY.startDate);
      setToDate(activeFY.endDate);
    }
  }, [activeFY?.id]);

  // Sync dates when Financial Year changes
  const handleFYChange = (fyId: string) => {
    setSelectedFYId(fyId);
    if (onSelectFY) {
      onSelectFY(fyId);
    }
    const fy = financialYears.find((f) => f.id === fyId);
    if (fy) {
      setFromDate(fy.startDate);
      setToDate(fy.endDate);
    }
  };

  // Currently selected Bank Account from Chart of Accounts
  const selectedAccount = useMemo(() => {
    return (
      bankAccountsFromCOA.find((a) => a.id === selectedAccountId) ||
      accounts.find((a) => a.id === selectedAccountId) ||
      bankAccountsFromCOA[0]
    );
  }, [bankAccountsFromCOA, accounts, selectedAccountId]);

  // Load saved bank closing balance when switching bank accounts or hydrated state changes
  useEffect(() => {
    if (!selectedAccount?.id) return;
    const saved =
      (bankReconciliationState ?? StorageService.getBankReconciliationState())
        .closingBalancesByAccount || {};
    if (typeof saved[selectedAccount.id] === 'number') {
      setBankClosingBalance(saved[selectedAccount.id]);
      setHasSavedClosingForAccount(true);
    } else {
      setBankClosingBalance(0);
      setHasSavedClosingForAccount(false);
    }
  }, [selectedAccount?.id, bankReconciliationState]);

  useEffect(() => {
    if (!bankReconciliationState) return;
    setReconciledMap((prev) => ({
      ...prev,
      ...(bankReconciliationState.reconciledEntries || {}),
    }));
  }, [bankReconciliationState]);

  // Compute Opening Balance before `fromDate` directly from General Ledger
  const openingBalance = useMemo(() => {
    if (!selectedAccount) return 0;
    const rawOpening = Number(selectedAccount.openingBalance) || 0;
    let bal = selectedAccount.openingType === 'debit' ? rawOpening : -rawOpening;

    const seenVoucherIds = new Set<string>();
    vouchers.forEach((v) => {
      if (seenVoucherIds.has(v.id)) return;
      seenVoucherIds.add(v.id);
      if (v.date < fromDate) {
        v.entries.forEach((e) => {
          if (e.accountId === selectedAccount.id) {
            bal += (Number(e.debit) || 0) - (Number(e.credit) || 0);
          }
        });
      }
    });

    return bal;
  }, [selectedAccount, vouchers, fromDate]);

  // Build Chronological Ledger Rows for the Selected Bank Account
  const { tableRows, periodDR, periodCR, netDR, netCR, netBalance, difference } = useMemo(() => {
    if (!selectedAccount) {
      return { tableRows: [], periodDR: 0, periodCR: 0, netDR: 0, netCR: 0, netBalance: 0, difference: 0 };
    }

    const rows: ReconciliationRow[] = [];
    let runningBal = openingBalance;
    let periodTotalDr = 0;
    let periodTotalCr = 0;

    // Sort vouchers chronologically and strictly by entry order (matching General Ledger & Sub Ledger)
    const seenVoucherIds = new Set<string>();
    const periodVouchers = [...vouchers]
      .filter((v) => {
        if (seenVoucherIds.has(v.id)) return false;
        seenVoucherIds.add(v.id);
        return v.date >= fromDate && v.date <= toDate;
      })
      .sort((a, b) =>
        compareLedgerEntryOrder(
          { date: a.date, id: a.id, createdAt: a.createdAt, docNo: a.voucherNo },
          { date: b.date, id: b.id, createdAt: b.createdAt, docNo: b.voucherNo }
        )
      );

    let serial = 0;
    periodVouchers.forEach((v) => {
      const bankEntries = v.entries.filter((e) => e.accountId === selectedAccount.id);
      if (bankEntries.length === 0) return;

      const oppEntries = v.entries.filter((e) => e.accountId !== selectedAccount.id);
      const party = v.partyName || oppEntries[0]?.accountName || 'Bank Transaction';
      const chq = v.chequeNo || v.referenceNo || '';

      bankEntries.forEach((be) => {
        serial += 1;
        const drAmt = Number(be.debit) || 0;
        const crAmt = Number(be.credit) || 0;

        periodTotalDr += drAmt;
        periodTotalCr += crAmt;
        runningBal += drAmt - crAmt;

        const rowId = `rec-${v.id}-${be.id}`;
        const savedCheck =
          reconciledMap[rowId] !== undefined
            ? reconciledMap[rowId]
            : Boolean(be.isReconciled);

        rows.push({
          id: rowId,
          sl: serial,
          voucherId: v.id,
          entryId: be.id,
          voucherNo: v.voucherNo,
          trnsDt: formatDateCaps(v.date),
          rawDate: v.date,
          name: party,
          note: be.description || v.narration || '',
          cheqNo: chq,
          dr: drAmt,
          cr: crAmt,
          balance: runningBal,
          isReconciled: savedCheck,
          rawVoucher: v,
        });
      });
    });

    const openingDr = openingBalance > 0 ? openingBalance : 0;
    const openingCr = openingBalance < 0 ? Math.abs(openingBalance) : 0;
    const totalDrInclOpening = openingDr + periodTotalDr;
    const totalCrInclOpening = openingCr + periodTotalCr;
    const netBal = runningBal;
    const diff = netBal - (Number(bankClosingBalance) || 0);

    return {
      tableRows: rows,
      periodDR: periodTotalDr,
      periodCR: periodTotalCr,
      netDR: totalDrInclOpening,
      netCR: totalCrInclOpening,
      netBalance: netBal,
      difference: diff,
    };
  }, [selectedAccount, vouchers, fromDate, toDate, openingBalance, reconciledMap, bankClosingBalance]);

  // Synchronize bankClosingBalance default once netBalance is computed if no closing balance has been saved yet for this account
  useEffect(() => {
    if (!hasSavedClosingForAccount && bankClosingBalance === 0 && netBalance !== 0) {
      setBankClosingBalance(netBalance);
    }
  }, [netBalance, hasSavedClosingForAccount]);

  // Persist Bank Closing Balance edits per bank account
  const handleBankClosingBalanceChange = (val: number) => {
    setBankClosingBalance(val);
    setHasSavedClosingForAccount(true);
    if (!selectedAccount?.id) return;
    const current = bankReconciliationState ?? StorageService.getBankReconciliationState();
    const nextState: BankReconciliationStorageState = {
      ...current,
      reconciledEntries: current.reconciledEntries || reconciledMap,
      closingBalancesByAccount: {
        ...(current.closingBalancesByAccount || {}),
        [selectedAccount.id]: val,
      },
    };
    StorageService.saveBankReconciliationState(nextState);
    onSaveBankReconciliationState?.(nextState);
    triggerSavedNotice('Closing balance saved');
  };

  // Reconciliation summary counts
  const reconciledCount = useMemo(
    () => tableRows.filter((r) => r.isReconciled).length,
    [tableRows]
  );

  // Filtered rows by search term and status tab
  const filteredRows = useMemo(() => {
    let list = tableRows;
    if (statusFilter === 'reconciled') {
      list = list.filter((r) => r.isReconciled);
    } else if (statusFilter === 'unreconciled') {
      list = list.filter((r) => !r.isReconciled);
    }
    if (!submittedSearch.trim()) return list;
    const q = submittedSearch.toLowerCase();
    return list.filter(
      (r) =>
        r.voucherNo.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q) ||
        r.cheqNo.toLowerCase().includes(q)
    );
  }, [tableRows, submittedSearch, statusFilter]);

  // Persist reconciliation checkbox state to both StorageService and Voucher entries
  const persistReconciliationChanges = (
    nextMap: Record<string, boolean>,
    updatesByRow: { voucherId: string; entryId: string; isReconciled: boolean }[],
    noticeMessage: string
  ) => {
    setReconciledMap(nextMap);

    const currentStorage = bankReconciliationState ?? StorageService.getBankReconciliationState();
    const nextState: BankReconciliationStorageState = {
      ...currentStorage,
      reconciledEntries: nextMap,
    };
    StorageService.saveBankReconciliationState(nextState);
    onSaveBankReconciliationState?.(nextState);

    if (onSaveVouchers && updatesByRow.length > 0) {
      const nowIso = new Date().toISOString();
      const updateLookup = new Map<string, boolean>();
      updatesByRow.forEach((u) => {
        updateLookup.set(`${u.voucherId}::${u.entryId}`, u.isReconciled);
      });

      const updatedVouchers = vouchers.map((v) => {
        let voucherModified = false;
        const nextEntries = v.entries.map((e) => {
          const key = `${v.id}::${e.id}`;
          if (!updateLookup.has(key)) return e;
          voucherModified = true;
          const nextChecked = Boolean(updateLookup.get(key));
          return {
            ...e,
            isReconciled: nextChecked,
            reconciledAt: nextChecked ? nowIso : undefined,
          };
        });
        return voucherModified ? { ...v, entries: nextEntries } : v;
      });

      onSaveVouchers(updatedVouchers);
    }

    triggerSavedNotice(noticeMessage);
  };

  // Toggle single row reconcile checkbox and save immediately
  const handleToggleReconcile = (row: ReconciliationRow) => {
    const nextVal = !row.isReconciled;
    const nextMap: Record<string, boolean> = {
      ...reconciledMap,
      [row.id]: nextVal,
    };
    persistReconciliationChanges(
      nextMap,
      [{ voucherId: row.voucherId, entryId: row.entryId, isReconciled: nextVal }],
      nextVal ? `${row.voucherNo} reconciled & saved` : `${row.voucherNo} unreconciled & saved`
    );
  };

  // Reconcile all and save immediately
  const handleReconcileAll = () => {
    const nextMap: Record<string, boolean> = { ...reconciledMap };
    const updates: { voucherId: string; entryId: string; isReconciled: boolean }[] = [];
    tableRows.forEach((r) => {
      nextMap[r.id] = true;
      updates.push({ voucherId: r.voucherId, entryId: r.entryId, isReconciled: true });
    });
    persistReconciliationChanges(nextMap, updates, 'All transactions reconciled & saved');
    setShowActionsDropdown(false);
  };

  // Unreconcile all and save immediately
  const handleUnreconcileAll = () => {
    const nextMap: Record<string, boolean> = { ...reconciledMap };
    const updates: { voucherId: string; entryId: string; isReconciled: boolean }[] = [];
    tableRows.forEach((r) => {
      nextMap[r.id] = false;
      updates.push({ voucherId: r.voucherId, entryId: r.entryId, isReconciled: false });
    });
    persistReconciliationChanges(nextMap, updates, 'All transactions unreconciled & saved');
    setShowActionsDropdown(false);
  };

  // Trigger Download based on selected format
  const handleDownload = async () => {
    if (reportFormat === 'pdf') {
      if (isDownloadingPdf) return;
      setIsDownloadingPdf(true);
      try {
        await downloadElementAsPdf({
          element: printRef.current,
          fileName: `Bank_Reconciliation_${selectedAccount?.code || 'Bank'}_${fromDate}_to_${toDate}`,
          orientation: 'landscape',
        });
      } catch (err) {
        console.error('Bank Reconciliation PDF export failed:', err);
      } finally {
        setIsDownloadingPdf(false);
      }
      return;
    }

    // Build CSV / Excel data
    let csvContent = 'SL,V NO,TRNS DT,NAME,NOTE,CHEQ NO,DR,CR,BALANCE,RECONCILE\n';
    csvContent += `"-","","${formatDateCaps(fromDate)}","Opening Balance","Opening Balance Date as at: ${formatDateCaps(fromDate)}","","${openingBalance > 0 ? openingBalance.toFixed(2) : '0.00'}","${openingBalance < 0 ? Math.abs(openingBalance).toFixed(2) : '0.00'}","${openingBalance.toFixed(2)}","YES"\n`;

    filteredRows.forEach((r) => {
      const sl = String(r.sl);
      const vNo = `"${r.voucherNo.replace(/"/g, '""')}"`;
      const dt = `"${r.trnsDt}"`;
      const name = `"${r.name.replace(/"/g, '""')}"`;
      const note = `"${r.note.replace(/"/g, '""')}"`;
      const chq = `"${r.cheqNo.replace(/"/g, '""')}"`;
      const dr = r.dr > 0 ? r.dr.toFixed(2) : '';
      const cr = r.cr > 0 ? r.cr.toFixed(2) : '';
      const bal = r.balance.toFixed(2);
      const rec = r.isReconciled ? 'YES' : 'NO';
      csvContent += `${sl},${vNo},${dt},${name},${note},${chq},${dr},${cr},${bal},${rec}\n`;
    });

    const isFilteredView = statusFilter !== 'all' || Boolean(submittedSearch.trim());
    const csvDrTotal = (isFilteredView ? 0 : (openingBalance > 0 ? openingBalance : 0)) + filteredRows.reduce((s, r) => s + r.dr, 0);
    const csvCrTotal = (isFilteredView ? 0 : (openingBalance < 0 ? Math.abs(openingBalance) : 0)) + filteredRows.reduce((s, r) => s + r.cr, 0);
    csvContent += `"","","","${isFilteredView ? 'Filtered Transactions Total' : 'Total (Opening + Period)'}","","","${csvDrTotal.toFixed(2)}","${csvCrTotal.toFixed(2)}","${netBalance.toFixed(2)}",""\n`;

    const extension = reportFormat === 'excel' ? 'xls' : reportFormat === 'word' ? 'doc' : 'csv';
    const mimeType = reportFormat === 'excel' ? 'application/vnd.ms-excel' : reportFormat === 'word' ? 'application/msword' : 'text/csv';

    const blob = new Blob([csvContent], { type: `${mimeType};charset=utf-8;` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bank_Reconciliation_${selectedAccount?.code || 'Bank'}_${fromDate}_to_${toDate}.${extension}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isMatched = Math.abs(difference) < 0.01;

  return (
    <div className="space-y-5">
      {/* Top Executive Control Panel */}
      <div className="no-print bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {/* Module Header & Export Toolbar */}
        <div className="px-5 py-4 border-b border-slate-200/80 bg-slate-50/70 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#16243b] text-white flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-tight">
                Bank Reconciliation Statement
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {selectedAccount ? `${selectedAccount.code} · ${selectedAccount.name}` : 'Select bank account'} · {reconciledCount} of {tableRows.length} entries cleared
              </p>
            </div>
          </div>

          {/* Right Toolbar: Format Segmented Control & Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Segmented Format Switcher */}
            <div
              className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg border border-slate-200"
              role="group"
              aria-label="Report Format"
            >
              {(['csv', 'excel', 'pdf', 'word'] as const).map((fmt) => {
                const active = reportFormat === fmt;
                const label = fmt === 'csv' ? 'CSV' : fmt === 'excel' ? 'Excel' : fmt === 'pdf' ? 'PDF' : 'Word';
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setReportFormat(fmt)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#16243b] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <ReportPrintButton
              targetRef={printRef}
              fileName={`Bank_Reconciliation_${selectedAccount?.code || 'Bank'}_${fromDate}_to_${toDate}`}
              orientation="landscape"
              label="Preview / Print"
              icon={<Eye className="w-3.5 h-3.5 shrink-0" />}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            />

            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloadingPdf}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isDownloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isDownloadingPdf ? 'Exporting...' : `Export ${reportFormat.toUpperCase()}`}</span>
            </button>

            <PdfDownloadButton
              targetRef={printRef}
              fileName={`Bank_Reconciliation_${selectedAccount?.code || 'Bank'}_${fromDate}_to_${toDate}`}
              orientation="landscape"
              className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-[#1e3a8a] hover:bg-[#1e40af] disabled:opacity-60 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            />
          </div>
        </div>

        {/* Filter Inputs Row */}
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Financial Year
              </label>
              <select
                value={selectedFYId}
                onChange={(e) => handleFYChange(e.target.value)}
                className="w-full h-9 text-xs border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 focus:outline-none bg-white font-medium text-slate-800"
              >
                {financialYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Bank / Ledger Account
              </label>
              <select
                value={selectedAccount?.id || selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full h-9 text-xs border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 focus:outline-none bg-white font-semibold text-slate-900"
              >
                {bankAccountsFromCOA.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.code} - {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-9 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 focus:outline-none bg-white font-medium text-slate-800"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-9 text-xs border border-slate-300 rounded-lg px-2.5 focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 focus:outline-none bg-white font-medium text-slate-800"
              />
            </div>
          </div>

          {/* Unified 5-Tile Reconciliation KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {/* Total DR */}
            <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/90 flex flex-col">
              <div className="h-5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap truncate">
                  Total Debit (DR)
                </span>
              </div>
              <div className="mt-2.5 h-9 flex items-center text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums leading-none whitespace-nowrap">
                {company.currencySymbol || '৳'}{' '}
                {netDR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] leading-snug text-slate-500 mt-2">
                {openingBalance > 0
                  ? `Opening ${company.currencySymbol || '৳'}${openingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} + Period ${company.currencySymbol || '৳'}${periodDR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : 'Period bank inflows'}
              </span>
            </div>

            {/* Total CR */}
            <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/90 flex flex-col">
              <div className="h-5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap truncate">
                  Total Credit (CR)
                </span>
              </div>
              <div className="mt-2.5 h-9 flex items-center text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums leading-none whitespace-nowrap">
                {company.currencySymbol || '৳'}{' '}
                {netCR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] leading-snug text-slate-500 mt-2">
                {openingBalance < 0
                  ? `Opening ${company.currencySymbol || '৳'}${Math.abs(openingBalance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} + Period ${company.currencySymbol || '৳'}${periodCR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : 'Period bank outflows'}
              </span>
            </div>

            {/* Book Net Balance */}
            <div className="bg-indigo-50/70 rounded-xl p-4 border border-indigo-200/90 flex flex-col">
              <div className="h-5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-800 whitespace-nowrap truncate">
                  Book Net Balance
                </span>
              </div>
              <div className="mt-2.5 h-9 flex items-center text-lg sm:text-xl font-bold text-indigo-950 font-mono tabular-nums leading-none whitespace-nowrap">
                {company.currencySymbol || '৳'}{' '}
                {netBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] leading-snug text-indigo-700 mt-2">
                Total Debit minus Total Credit
              </span>
            </div>

            {/* Bank Closing Balance */}
            <div className="bg-white rounded-xl p-4 border border-slate-200/90 flex flex-col">
              <div className="h-5 flex items-center justify-between gap-2">
                <label
                  htmlFor="bank-closing-balance-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap truncate"
                  title="Bank Statement Closing"
                >
                  Statement Closing
                </label>
              </div>
              <div className="mt-2.5 h-9 flex items-center border border-slate-300 rounded-lg bg-white px-2.5 focus-within:ring-2 focus-within:ring-indigo-600 focus-within:border-indigo-600">
                <span className="text-sm text-slate-400 font-mono mr-1.5 shrink-0">
                  {company.currencySymbol || '৳'}
                </span>
                <input
                  id="bank-closing-balance-input"
                  type="number"
                  step="0.01"
                  value={bankClosingBalance}
                  onChange={(e) => handleBankClosingBalanceChange(parseFloat(e.target.value) || 0)}
                  className="w-full text-right text-base font-mono font-bold text-slate-900 focus:outline-none bg-transparent tabular-nums"
                />
              </div>
              <span className="text-[11px] leading-snug text-slate-500 mt-2">
                As per bank statement
              </span>
            </div>

            {/* Difference / Variance */}
            <div
              className={`rounded-xl p-4 border flex flex-col ${
                isMatched
                  ? 'bg-emerald-50/70 border-emerald-200/90'
                  : 'bg-rose-50/70 border-rose-200/90'
              }`}
            >
              <div className="h-5 flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${
                    isMatched ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  Difference
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[10.5px] font-semibold whitespace-nowrap shrink-0 ${
                    isMatched ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {isMatched ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Matched</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Variance</span>
                    </>
                  )}
                </span>
              </div>
              <div
                className={`mt-2.5 h-9 flex items-center text-lg sm:text-xl font-bold font-mono tabular-nums leading-none whitespace-nowrap ${
                  isMatched ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {company.currencySymbol || '৳'}{' '}
                {difference.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className={`text-[11px] leading-snug mt-2 ${isMatched ? 'text-emerald-700' : 'text-rose-700'}`}>
                Book minus statement
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Reconciliation Ledger Card */}
      <div ref={printRef} className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden print-container">
        {/* Clean Architectural Statement Header */}
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
              {company.legalName || company.companyName}
            </div>
            <h2 className="text-lg font-bold text-[#16243b] mt-0.5">
              Bank Reconciliation — {selectedAccount?.code} {selectedAccount?.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Statement Period: {formatDateCaps(fromDate)} to {formatDateCaps(toDate)}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{savedNotice}</span>
              </span>
            )}
            <div className="hidden sm:block text-right text-xs">
              <div className="text-slate-400 font-medium">Reconciliation Progress</div>
              <div className="font-mono font-bold text-slate-800 tabular-nums">
                {reconciledCount} / {tableRows.length} Cleared
              </div>
            </div>
          </div>
        </div>

        {/* Table Filter, Status Tabs & Actions Toolbar */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box */}
            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center border border-slate-300 rounded-lg bg-white focus-within:ring-2 focus-within:ring-indigo-600 focus-within:border-indigo-600">
                <Search className="w-3.5 h-3.5 text-slate-400 ml-2.5 shrink-0" />
                <input
                  type="text"
                  placeholder="Search voucher, party, cheque..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (!e.target.value.trim()) setSubmittedSearch('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setSubmittedSearch(searchTerm);
                  }}
                  className="px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none w-48 sm:w-64 bg-transparent"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setSubmittedSearch('');
                    }}
                    className="pr-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSubmittedSearch(searchTerm)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              >
                Go
              </button>
            </div>

            {/* Segmented Status Filter */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              {([
                { id: 'all', label: `All (${tableRows.length})` },
                { id: 'unreconciled', label: `Pending (${tableRows.length - reconciledCount})` },
                { id: 'reconciled', label: `Reconciled (${reconciledCount})` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#16243b] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Actions Dropdown */}
          <div className="relative self-end lg:self-auto" ref={actionsRef}>
            <button
              type="button"
              onClick={() => setShowActionsDropdown(!showActionsDropdown)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            >
              <span>Bulk Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {showActionsDropdown && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1.5 text-xs">
                <button
                  type="button"
                  onClick={handleReconcileAll}
                  className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Reconcile All Vouchers</span>
                </button>
                <button
                  type="button"
                  onClick={handleUnreconcileAll}
                  className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                  <span>Unreconcile All</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownload();
                    setShowActionsDropdown(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer border-t border-slate-100 mt-1 pt-2"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Export to {reportFormat.toUpperCase()}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Printable & Interactive Table with Deep Slate-Navy Header */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[1060px]">
            <thead>
              <tr className="bg-[#16243b] text-slate-100 font-semibold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-3 w-12 text-center border-r border-slate-700/70">SL</th>
                <th className="py-3 px-3 w-28 text-left border-r border-slate-700/70">V No</th>
                <th className="py-3 px-3 w-28 text-left border-r border-slate-700/70">Trns Dt</th>
                <th className="py-3 px-3 min-w-[180px] text-left border-r border-slate-700/70">Party / Head</th>
                <th className="py-3 px-3 min-w-[230px] text-left border-r border-slate-700/70">Note</th>
                <th className="py-3 px-3 w-28 text-left border-r border-slate-700/70">Cheq No</th>
                <th className="py-3 px-3 w-28 text-right border-r border-slate-700/70">Debit (DR)</th>
                <th className="py-3 px-3 w-28 text-right border-r border-slate-700/70">Credit (CR)</th>
                <th className="py-3 px-3 w-32 text-right border-r border-slate-700/70">Balance</th>
                <th className="py-3 px-3 w-24 text-center">Cleared</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {/* Row 1: Opening Balance */}
              <tr className="bg-slate-50/70 hover:bg-slate-100/60 transition-colors">
                <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono text-slate-400 text-center">-</td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono text-slate-400"></td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                  {formatDateCaps(fromDate)}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 font-bold text-slate-900 whitespace-nowrap">
                  Opening Balance
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 text-slate-600">
                  Opening Balance Date as at: {formatDateCaps(fromDate)}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono text-slate-400"></td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono text-slate-700 tabular-nums">
                  {openingBalance > 0
                    ? openingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : openingBalance === 0
                    ? '0.00'
                    : ''}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono text-slate-700 tabular-nums">
                  {openingBalance < 0
                    ? Math.abs(openingBalance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : ''}
                </td>
                <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono font-bold text-slate-900 tabular-nums">
                  {openingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-2.5 px-3 text-center">
                  <input
                    type="checkbox"
                    checked={true}
                    disabled
                    className="rounded border-slate-300 accent-indigo-700 h-3.5 w-3.5 cursor-not-allowed opacity-50"
                  />
                </td>
              </tr>

              {/* Transactions Rows */}
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 text-slate-400 mb-2">
                      <FileText className="w-5 h-5" />
                    </div>
                    <p className="font-semibold text-slate-700">No Matching Bank Transactions Found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      No vouchers match the active filters for {selectedAccount?.name} between {formatDateCaps(fromDate)} and {formatDateCaps(toDate)}.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-indigo-50/40 ${row.isReconciled ? 'bg-white' : 'bg-amber-50/25'}`}
                  >
                    <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono font-semibold text-slate-500 text-center tabular-nums">
                      {row.sl}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {row.rawVoucher && onViewVoucher ? (
                        <button
                          type="button"
                          onClick={() => onViewVoucher(row.rawVoucher!)}
                          className="text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer"
                          title="Click to view full voucher"
                        >
                          {row.voucherNo}
                        </button>
                      ) : (
                        <span>{row.voucherNo}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                      {row.trnsDt}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 font-semibold text-slate-900">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 text-slate-600">
                      {row.note}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 font-mono text-slate-700 whitespace-nowrap">
                      {row.cheqNo || '-'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {row.dr > 0 ? row.dr.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {row.cr > 0 ? row.cr.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 text-right font-mono font-bold text-slate-950 whitespace-nowrap tabular-nums">
                      {row.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={row.isReconciled}
                        onChange={() => handleToggleReconcile(row)}
                        className="rounded border-slate-300 accent-indigo-700 h-4 w-4 cursor-pointer"
                        title={row.isReconciled ? 'Click to mark unreconciled' : 'Click to mark reconciled'}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              {(() => {
                const isFilteredView = statusFilter !== 'all' || Boolean(submittedSearch.trim());
                const footerDr = isFilteredView
                  ? filteredRows.reduce((sum, r) => sum + r.dr, 0)
                  : netDR;
                const footerCr = isFilteredView
                  ? filteredRows.reduce((sum, r) => sum + r.cr, 0)
                  : netCR;
                const footerBal = isFilteredView ? footerDr - footerCr : netBalance;

                return (
                  <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900 text-xs">
                    <td colSpan={6} className="py-3 px-3 border-r border-slate-200/80 text-right uppercase tracking-wider text-[11px] text-slate-700">
                      {isFilteredView ? 'Filtered Transactions Total' : 'Total (Opening + Period)'}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200/80 text-right font-mono tabular-nums whitespace-nowrap">
                      {footerDr.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200/80 text-right font-mono tabular-nums whitespace-nowrap">
                      {footerCr.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200/80 text-right font-mono tabular-nums whitespace-nowrap text-[#16243b]">
                      {footerBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-center text-[11px] font-semibold text-slate-500">
                      {isFilteredView ? `${filteredRows.length} rows` : `${reconciledCount}/${tableRows.length}`}
                    </td>
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>

        {/* Table Footer */}
        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium">
          <span>
            Showing {filteredRows.length} transaction{filteredRows.length === 1 ? '' : 's'} (+ Opening Balance)
          </span>
          <span className="font-mono tabular-nums">
            {filteredRows.length > 0 ? `1 - ${filteredRows.length + 1}` : '1 - 1'}
          </span>
        </div>
      </div>
    </div>
  );
};
