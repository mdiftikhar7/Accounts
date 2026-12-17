import { AccountHead, Voucher, SalesInvoice, PurchaseInvoice, BankBranch, Customer, Vendor, FinancialYear, MoneyReceipt } from '../types';
import { getLocalDateISO } from './formatters';

export interface LedgerRow {
  id: string;
  date: string;
  voucherNo: string;
  voucherType: string;
  referenceNo?: string;
  partyName?: string;
  narration: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface AccountLedgerResult {
  account: AccountHead;
  openingBalance: number;
  openingType: 'debit' | 'credit';
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingType: 'debit' | 'credit';
  rows: LedgerRow[];
}

export interface SubLedgerRow {
  id: string;
  date: string;
  docNo: string;
  docType: string;
  narration: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface SubLedgerResult {
  partyId: string;
  partyName: string;
  partyType: 'customer' | 'vendor' | 'employee' | 'bank';
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  rows: SubLedgerRow[];
}

export interface TrialBalanceItem {
  id: string;
  code: string;
  name: string;
  category: string;
  type: string;
  debit: number;
  credit: number;
}

export interface ProfitAndLossReport {
  operatingRevenue: { code: string; name: string; amount: number }[];
  totalRevenue: number;
  costOfGoodsSold: { code: string; name: string; amount: number }[];
  totalCOGS: number;
  grossProfit: number;
  operatingExpenses: { code: string; name: string; amount: number }[];
  totalOperatingExpenses: number;
  operatingProfit: number;
  financialExpenses: { code: string; name: string; amount: number }[];
  totalFinancialExpenses: number;
  netProfit: number;
}

export interface BalanceSheetReport {
  currentAssets: { code: string; name: string; amount: number }[];
  totalCurrentAssets: number;
  nonCurrentAssets: { code: string; name: string; amount: number }[];
  totalNonCurrentAssets: number;
  totalAssets: number;

  currentLiabilities: { code: string; name: string; amount: number }[];
  totalCurrentLiabilities: number;
  longTermLiabilities: { code: string; name: string; amount: number }[];
  totalLongTermLiabilities: number;
  totalLiabilities: number;

  equityItems: { code: string; name: string; amount: number }[];
  retainedEarningsForwarded: number;
  retainedEarningsCurrentYear: number;
  totalRetainedEarnings: number;
  priorFYName?: string;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
  difference: number;
}

export interface AgingDocumentDetail {
  id: string;
  docNo: string;
  docDate: string; // Sales Invoice Date / Purchase Invoice Date / Voucher Date / 'Opening'
  docType: 'Sales Invoice' | 'Purchase Invoice' | 'Opening Balance' | 'Manual Voucher';
  daysAged: number; // Always counted strictly from Sales/Purchase Invoice Date to As of Date
  billedAmount: number;
  settledAmount: number;
  dueAmount: number;
  bucket: '0-30' | '31-60' | '61-90' | '90+' | 'settled';
}

export interface AgingBucket {
  partyId: string;
  partyCode?: string;
  partyName: string;
  phone: string;
  district?: string;
  creditDays?: number;
  totalBilled?: number;
  totalSettled?: number;
  unappliedCredit?: number;
  current0_30: number;
  days31_60: number;
  days61_90: number;
  days90Plus: number;
  totalDue: number;
  documents?: AgingDocumentDetail[];
}

const extractEntryTimestampMs = (id?: string, createdAt?: string): number => {
  if (createdAt) {
    const parsed = Date.parse(createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (id) {
    const epochMatch = /(\d{13})/.exec(id);
    if (epochMatch) return Number(epochMatch[1]);
    const seqMatch = /-(\d+)$/.exec(id);
    if (seqMatch) return Number(seqMatch[1]);
  }
  return 0;
};

const getDocSortRank = (docNo: string): number => {
  if (docNo.startsWith('JV-')) return 0;
  if (docNo.startsWith('RV-') || docNo.startsWith('PV-')) return 1;
  return 0;
};

export const compareLedgerEntryOrder = (
  a: { date: string; id?: string; createdAt?: string; docNo: string },
  b: { date: string; id?: string; createdAt?: string; docNo: string }
): number => {
  const dateCmp = a.date.localeCompare(b.date);
  if (dateCmp !== 0) return dateCmp;

  const tsA = extractEntryTimestampMs(a.id, a.createdAt);
  const tsB = extractEntryTimestampMs(b.id, b.createdAt);
  if (tsA !== tsB) return tsA - tsB;

  const rankCmp = getDocSortRank(a.docNo) - getDocSortRank(b.docNo);
  if (rankCmp !== 0) return rankCmp;

  return a.docNo.localeCompare(b.docNo, undefined, { numeric: true, sensitivity: 'base' });
};

/**
 * Calculates General Ledger for an account
 */
export function calculateAccountLedger(
  account: AccountHead,
  vouchers: Voucher[],
  startDate?: string,
  endDate?: string
): AccountLedgerResult {
  // Sort vouchers chronologically and by entry sequence (serial by entry)
  const sorted = [...vouchers].sort((a, b) =>
    compareLedgerEntryOrder(
      { date: a.date, id: a.id, createdAt: a.createdAt, docNo: a.voucherNo },
      { date: b.date, id: b.id, createdAt: b.createdAt, docNo: b.voucherNo }
    )
  );

  // Determine initial balance prior to startDate
  let runningBal = account.openingType === 'debit' ? account.openingBalance : -account.openingBalance;

  const inPeriodVouchers: Voucher[] = [];
  const seenVoucherIds = new Set<string>();

  for (const v of sorted) {
    if (seenVoucherIds.has(v.id)) continue;
    seenVoucherIds.add(v.id);

    const matchingEntries = v.entries.filter((entry) => entry.accountId === account.id);
    if (matchingEntries.length === 0) continue;

    const isBeforeStart = startDate && v.date < startDate;
    const isAfterEnd = endDate && v.date > endDate;

    if (isBeforeStart) {
      for (const entry of matchingEntries) {
        runningBal += (Number(entry.debit) || 0) - (Number(entry.credit) || 0);
      }
    } else if (!isAfterEnd) {
      inPeriodVouchers.push(v);
    }
  }

  const periodOpening = runningBal;
  const openingType: 'debit' | 'credit' = periodOpening >= 0 ? 'debit' : 'credit';

  let totalDebit = 0;
  let totalCredit = 0;
  const rows: LedgerRow[] = [];
  let curBalance = periodOpening;

  for (const v of inPeriodVouchers) {
    const matchingEntries = v.entries.filter((entry) => entry.accountId === account.id);
    if (matchingEntries.length === 0) continue;

    const voucherDebit = matchingEntries.reduce((sum, entry) => sum + (Number(entry.debit) || 0), 0);
    const voucherCredit = matchingEntries.reduce((sum, entry) => sum + (Number(entry.credit) || 0), 0);

    totalDebit += voucherDebit;
    totalCredit += voucherCredit;
    curBalance += voucherDebit - voucherCredit;

    const distinctDescriptions = Array.from(
      new Set(
        matchingEntries
          .map((e) => (e.description || '').trim())
          .filter(Boolean)
      )
    );
    const consolidatedNarration =
      distinctDescriptions.length > 0 ? distinctDescriptions.join(' | ') : v.narration;

    const partyName =
      v.partyName || matchingEntries.find((e) => Boolean(e.subLedgerName))?.subLedgerName;

    rows.push({
      id: v.id,
      date: v.date,
      voucherNo: v.voucherNo,
      voucherType: v.type.toUpperCase(),
      referenceNo: v.referenceNo || v.chequeNo,
      partyName,
      narration: consolidatedNarration,
      debit: voucherDebit,
      credit: voucherCredit,
      runningBalance: curBalance,
    });
  }

  const closingBalance = Math.abs(curBalance);
  const closingType: 'debit' | 'credit' = curBalance >= 0 ? 'debit' : 'credit';

  return {
    account,
    openingBalance: Math.abs(periodOpening),
    openingType,
    totalDebit,
    totalCredit,
    closingBalance,
    closingType,
    rows,
  };
}

/**
 * Calculates Sub Ledger for Customer / Vendor / Bank
 */
export function calculateSubLedger(
  partyId: string,
  partyName: string,
  partyType: 'customer' | 'vendor' | 'employee' | 'bank',
  vouchers: Voucher[],
  salesInvoices: SalesInvoice[],
  purchaseInvoices: PurchaseInvoice[],
  openingBal: number = 0,
  startDate?: string,
  endDate?: string,
  options?: { accountId?: string; partyLinkedAccountId?: string }
): SubLedgerResult {
  const filterAccountId = options?.accountId || '';
  const partyLinkedAccountId =
    options?.partyLinkedAccountId ||
    (partyType === 'customer' ? 'acc-1130' : partyType === 'vendor' ? 'acc-2110' : '');

  const effectiveOpeningBal =
    filterAccountId && partyLinkedAccountId && filterAccountId !== partyLinkedAccountId
      ? 0
      : filterAccountId && partyType === 'employee'
      ? 0
      : openingBal;

  if (!partyId) {
    return {
      partyId: '',
      partyName,
      partyType,
      openingBalance: 0,
      totalDebit: 0,
      totalCredit: 0,
      closingBalance: 0,
      rows: [],
    };
  }

  const events: {
    id: string;
    date: string;
    docNo: string;
    docType: string;
    narration: string;
    debit: number;
    credit: number;
    sortId?: string;
    createdAt?: string;
  }[] = [];

  const isCashOrBankEntry = (entry: Voucher['entries'][number]) => {
    const code = entry.accountCode || '';
    const name = (entry.accountName || '').toLowerCase();
    return (
      code === '1110' ||
      code === '1115' ||
      /^112\d/.test(code) ||
      name.includes('cash in hand') ||
      name.includes('petty cash') ||
      name.includes('bank (') ||
      name.includes('bank corporate') ||
      name.includes('bank ltd') ||
      name.includes('bank plc')
    );
  };

  const isTaxOrVatEntry = (entry: Voucher['entries'][number]) => {
    const code = entry.accountCode || '';
    const name = (entry.accountName || '').toLowerCase();
    return (
      code === '1150' ||
      code === '2120' ||
      code === '2130' ||
      code === '2140' ||
      name.includes('vat payable') ||
      name.includes('tds') ||
      name.includes('vds') ||
      name.includes('ait')
    );
  };

  const isCustomerControlEntry = (entry: Voucher['entries'][number]) => {
    const code = entry.accountCode || '';
    const name = (entry.accountName || '').toLowerCase();
    return (
      code === '1130' ||
      entry.accountId === 'acc-1130' ||
      name.includes('accounts receivable') ||
      name.includes('trade debtors')
    );
  };

  const isVendorControlEntry = (entry: Voucher['entries'][number]) => {
    const code = entry.accountCode || '';
    const name = (entry.accountName || '').toLowerCase();
    return (
      code === '2110' ||
      entry.accountId === 'acc-2110' ||
      name.includes('accounts payable') ||
      name.includes('trade creditors')
    );
  };

  const seenVoucherIds = new Set<string>();
  const hasAutoMr1Voucher = vouchers.some((v) => v.id === 'vch-auto-rv-mr-1');

  // Vouchers matching party (strictly isolated to the requested party & type)
  for (const v of vouchers) {
    if (seenVoucherIds.has(v.id)) continue;
    seenVoucherIds.add(v.id);

    // Avoid double-counting legacy sample voucher vch-3 when auto-journal for mr-1 is present
    if (v.id === 'vch-3' && hasAutoMr1Voucher) {
      continue;
    }

    const explicitEntries = v.entries.filter((e) => {
      if (e.subLedgerId === partyId && (!e.subLedgerType || e.subLedgerType === partyType)) {
        return true;
      }
      if (
        partyType === 'bank' &&
        partyLinkedAccountId &&
        (!e.subLedgerId || e.subLedgerId === partyId) &&
        (!e.subLedgerType || e.subLedgerType === 'bank') &&
        e.accountId === partyLinkedAccountId
      ) {
        return true;
      }
      return false;
    });

    const isPartyVoucher =
      v.partyId === partyId && (!v.partyType || v.partyType === partyType);

    if (!isPartyVoucher && explicitEntries.length === 0) {
      continue;
    }

    // Never bleed entries explicitly tagged to a different party/sub-ledger
    const unallocatedEntries = v.entries.filter(
      (e) =>
        (!e.subLedgerId || e.subLedgerId === partyId) &&
        (!e.subLedgerType || e.subLedgerType === partyType)
    );
    const candidateEntries = explicitEntries.length > 0 ? explicitEntries : unallocatedEntries;
    if (candidateEntries.length === 0) {
      continue;
    }

    let selectedEntries: Voucher['entries'] = [];

    if (filterAccountId) {
      selectedEntries = candidateEntries.filter((e) => e.accountId === filterAccountId);
    } else if (partyType === 'customer') {
      const arEntries = candidateEntries.filter(isCustomerControlEntry);
      if (arEntries.length > 0) {
        selectedEntries = arEntries;
      } else {
        const nonOffset = candidateEntries.filter(
          (e) =>
            !isCashOrBankEntry(e) &&
            !isTaxOrVatEntry(e) &&
            !(e.accountCode || '').startsWith('4')
        );
        selectedEntries = nonOffset.length > 0 ? [nonOffset[0]] : candidateEntries.slice(0, 1);
      }
    } else if (partyType === 'vendor') {
      const apEntries = candidateEntries.filter(isVendorControlEntry);
      if (apEntries.length > 0) {
        selectedEntries = apEntries;
      } else {
        const nonOffset = candidateEntries.filter(
          (e) => !isCashOrBankEntry(e) && !isTaxOrVatEntry(e)
        );
        selectedEntries = nonOffset.length > 0 ? [nonOffset[0]] : candidateEntries.slice(0, 1);
      }
    } else if (partyType === 'employee') {
      const salaryEntries = candidateEntries.filter(
        (e) =>
          e.accountCode === '2150' ||
          e.accountId === 'acc-2150' ||
          (e.accountName || '').toLowerCase().includes('salary') ||
          (e.accountName || '').toLowerCase().includes('salaries')
      );
      if (salaryEntries.length > 0) {
        const payableOnly = salaryEntries.filter(
          (e) => e.accountCode === '2150' || e.accountId === 'acc-2150'
        );
        selectedEntries = payableOnly.length > 0 ? payableOnly : [salaryEntries[0]];
      } else {
        const nonOffset = candidateEntries.filter(
          (e) => !isCashOrBankEntry(e) && !isTaxOrVatEntry(e)
        );
        selectedEntries = nonOffset.length > 0 ? [nonOffset[0]] : candidateEntries.slice(0, 1);
      }
    } else if (partyType === 'bank') {
      const bankEntries = partyLinkedAccountId
        ? candidateEntries.filter((e) => e.accountId === partyLinkedAccountId)
        : candidateEntries;
      selectedEntries = bankEntries.length > 0 ? bankEntries : candidateEntries.slice(0, 1);
    } else {
      selectedEntries = candidateEntries.slice(0, 1);
    }

    selectedEntries.forEach((entry, entryIdx) => {
      events.push({
        id: `${v.id}-${entry.id}-${entryIdx}`,
        date: v.date,
        docNo: v.voucherNo,
        docType: v.type.toUpperCase() + ' Voucher',
        narration: entry.description || v.narration,
        debit: entry.debit,
        credit: entry.credit,
        sortId: v.id,
        createdAt: v.createdAt,
      });
    });
  }

  // If customer, include Sales Invoices (Debit AR) only if recorded and not already posted in vouchers
  if (
    partyType === 'customer' &&
    (!filterAccountId || filterAccountId === (partyLinkedAccountId || 'acc-1130'))
  ) {
    for (const inv of salesInvoices) {
      if (inv.customerId === partyId && inv.isRecorded !== false) {
        const alreadyInVouchers = vouchers.some(
          (v) =>
            (v.sourceType === 'sales_invoice' && (v.sourceId === inv.id || v.sourceDocNo === inv.invoiceNo)) ||
            v.voucherNo === `JV-${inv.invoiceNo}` ||
            (v.partyId === partyId &&
              (!v.partyType || v.partyType === 'customer') &&
              v.type === 'journal' &&
              (v.sourceDocNo === inv.invoiceNo || v.referenceNo === inv.invoiceNo))
        );
        if (!alreadyInVouchers) {
          events.push({
            id: `inv-${inv.id}`,
            date: inv.date,
            docNo: inv.invoiceNo,
            docType: 'Sales Invoice',
            narration: `Goods/Services sold under Challan ${inv.challanNo || 'N/A'}`,
            debit: inv.grandTotal,
            credit: 0,
            sortId: inv.id,
            createdAt: inv.recordedAt,
          });
        }
      }
    }
  }

  // If vendor, include Purchase Invoices (Credit AP) only if recorded and not already posted in vouchers
  if (
    partyType === 'vendor' &&
    (!filterAccountId || filterAccountId === (partyLinkedAccountId || 'acc-2110'))
  ) {
    for (const bill of purchaseInvoices) {
      if (bill.vendorId === partyId && bill.isRecorded !== false) {
        const alreadyInVouchers = vouchers.some(
          (v) =>
            (v.sourceType === 'purchase_invoice' && (v.sourceId === bill.id || v.sourceDocNo === bill.billNo)) ||
            v.voucherNo === `JV-${bill.billNo}` ||
            (v.partyId === partyId &&
              (!v.partyType || v.partyType === 'vendor') &&
              v.type === 'journal' &&
              (v.sourceDocNo === bill.billNo || v.referenceNo === bill.billNo))
        );
        if (!alreadyInVouchers) {
          events.push({
            id: `bill-${bill.id}`,
            date: bill.date,
            docNo: bill.billNo,
            docType: 'Purchase Bill',
            narration: `Vendor Invoice ${bill.vendorInvoiceNo || 'N/A'}`,
            debit: 0,
            credit: bill.grandTotal,
            sortId: bill.id,
            createdAt: bill.recordedAt,
          });
        }
      }
    }
  }

  // Sort chronologically and by entry sequence (serial by entry)
  events.sort((a, b) =>
    compareLedgerEntryOrder(
      { date: a.date, id: a.sortId || a.id, createdAt: a.createdAt, docNo: a.docNo },
      { date: b.date, id: b.sortId || b.id, createdAt: b.createdAt, docNo: b.docNo }
    )
  );

  // Asset/Receivable sub-ledgers (customer, bank) increase on Debit (+Dr -Cr).
  // Liability/Payable sub-ledgers (vendor, employee) increase on Credit (+Cr -Dr).
  const isLiabilityParty = partyType === 'vendor' || partyType === 'employee';

  let running = effectiveOpeningBal;
  let totalDebit = 0;
  let totalCredit = 0;
  const rows: SubLedgerRow[] = [];

  for (const ev of events) {
    if (startDate && ev.date < startDate) {
      running += isLiabilityParty ? ev.credit - ev.debit : ev.debit - ev.credit;
    }
  }
  const periodOpening = running;

  for (const ev of events) {
    if (startDate && ev.date < startDate) {
      continue;
    }
    if (endDate && ev.date > endDate) {
      continue;
    }

    running += isLiabilityParty ? ev.credit - ev.debit : ev.debit - ev.credit;
    totalDebit += ev.debit;
    totalCredit += ev.credit;

    rows.push({
      ...ev,
      runningBalance: running,
    });
  }

  return {
    partyId,
    partyName,
    partyType,
    openingBalance: periodOpening,
    totalDebit,
    totalCredit,
    closingBalance: running,
    rows,
  };
}

export function getUnpollutedRetainedEarningsOpening(
  accounts: AccountHead[],
  financialYears: FinancialYear[] = []
): number {
  const reAccount = accounts.find(
    (a) => a.code === '3200' || a.name.toLowerCase().includes('retained earnings')
  );
  if (!reAccount) return 0;

  const currentSigned =
    reAccount.openingType === 'debit' ? reAccount.openingBalance : -reAccount.openingBalance;

  // True balanced COA opening balance implied by all non-Retained-Earnings accounts
  const otherSignedSum = accounts
    .filter(
      (a) =>
        !(a.isSystem && !a.parentId) &&
        a.id !== reAccount.id &&
        a.code !== '3200' &&
        !a.name.toLowerCase().includes('retained earnings')
    )
    .reduce(
      (sum, a) => sum + (a.openingType === 'debit' ? a.openingBalance : -a.openingBalance),
      0
    );

  // If 3200 was overwritten with forwarded RE (so -currentSigned !== otherSignedSum),
  // restore the implied base COA opening balance (0 when COA openings are cleared).
  const impliedReCredit = otherSignedSum; // positive means RE needs credit of otherSignedSum
  const currentReCredit = -currentSigned;

  if (Math.abs(currentReCredit - impliedReCredit) > 0.001) {
    const matchesForwarded =
      financialYears.length === 0 ||
      financialYears.some(
        (fy) =>
          typeof fy.retainedEarningsForwarded === 'number' &&
          Math.abs(fy.retainedEarningsForwarded - currentReCredit) < 0.01
      );
    if (matchesForwarded || otherSignedSum === 0) {
      return impliedReCredit;
    }
  }

  return currentReCredit;
}

/**
 * Calculates Trial Balance across all account heads.
 * - Permanent accounts (Asset, Liability, Equity) carry cumulative balances up to `asOfDate`.
 * - Nominal accounts (Revenue, Expense) reset at the start of the selected Financial Year;
 *   all prior-year nominal net profit/(loss) closes into Retained Earnings (3200) under Owners' Equity.
 */
export function calculateTrialBalance(
  accounts: AccountHead[],
  vouchers: Voucher[],
  asOfDate?: string,
  startDate?: string,
  financialYears: FinancialYear[] = [],
  activeFY?: FinancialYear
): {
  items: TrialBalanceItem[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  diff: number;
  priorRetainedEarningsClosed: number;
} {
  const items: TrialBalanceItem[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  const baseReCredit = getUnpollutedRetainedEarningsOpening(accounts, financialYears);

  // Determine the Financial Year start date for nominal (Revenue & Expense) account closing
  let nominalStartDate = startDate;
  if (activeFY && startDate && startDate >= activeFY.startDate && startDate <= activeFY.endDate) {
    nominalStartDate = activeFY.startDate;
  } else if (startDate && financialYears.length > 0) {
    const matchingFY = financialYears.find(
      (fy) => startDate >= fy.startDate && startDate <= fy.endDate
    );
    if (matchingFY) {
      nominalStartDate = matchingFY.startDate;
    }
  }

  // Sum prior-period net debit of all Revenue & Expense accounts strictly before nominalStartDate.
  // Negative priorNominalNetDebit = prior-year Net Profit (Credit to Retained Earnings 3200).
  // Positive priorNominalNetDebit = prior-year Net Loss (Debit to Retained Earnings 3200).
  let priorNominalNetDebit = 0;
  if (nominalStartDate) {
    const nominalAccountIds = new Set<string>();
    for (const acc of accounts) {
      if (acc.type === 'revenue' || acc.type === 'expense') {
        nominalAccountIds.add(acc.id);
        const initialSigned =
          acc.openingType === 'debit' ? acc.openingBalance : -acc.openingBalance;
        priorNominalNetDebit += initialSigned;
      }
    }

    const seenVoucherIds = new Set<string>();
    for (const v of vouchers) {
      if (seenVoucherIds.has(v.id)) continue;
      seenVoucherIds.add(v.id);
      if (v.date >= nominalStartDate) continue;
      if (asOfDate && v.date > asOfDate) continue;

      for (const entry of v.entries) {
        if (nominalAccountIds.has(entry.accountId)) {
          priorNominalNetDebit += (Number(entry.debit) || 0) - (Number(entry.credit) || 0);
        }
      }
    }
  }

  let retainedEarningsApplied = false;

  for (const acc of accounts) {
    const isRetainedEarnings =
      acc.code === '3200' || acc.name.toLowerCase().includes('retained earnings');
    const isNominal = acc.type === 'revenue' || acc.type === 'expense';

    let net = 0;

    if (isNominal && nominalStartDate) {
      // Nominal accounts show only current Financial Year activity (from nominalStartDate to asOfDate)
      const nominalAccount: AccountHead = {
        ...acc,
        openingBalance: 0,
        openingType: acc.type === 'revenue' ? 'credit' : 'debit',
      };
      const ledger = calculateAccountLedger(nominalAccount, vouchers, nominalStartDate, asOfDate);
      net = ledger.rows.reduce((sum, r) => sum + (r.debit - r.credit), 0);
    } else {
      const effectiveAccount: AccountHead = isRetainedEarnings
        ? {
            ...acc,
            openingBalance: Math.abs(baseReCredit),
            openingType: baseReCredit >= 0 ? 'credit' : 'debit',
          }
        : acc;

      const ledger = calculateAccountLedger(effectiveAccount, vouchers, startDate, asOfDate);
      net =
        (ledger.openingType === 'debit' ? ledger.openingBalance : -ledger.openingBalance) +
        ledger.rows.reduce((sum, r) => sum + (r.debit - r.credit), 0);

      if (isRetainedEarnings && !retainedEarningsApplied) {
        net += priorNominalNetDebit;
        retainedEarningsApplied = true;
      }
    }

    if (Math.abs(net) < 0.001) continue;

    const debit = net > 0 ? net : 0;
    const credit = net < 0 ? Math.abs(net) : 0;

    totalDebit += debit;
    totalCredit += credit;

    items.push({
      id: acc.id,
      code: acc.code,
      name: acc.name,
      category: acc.category,
      type: acc.type,
      debit,
      credit,
    });
  }

  // Fallback: if COA has no Retained Earnings (3200) account but prior-year profit/loss exists,
  // include it explicitly under Owners' Equity so Trial Balance remains complete & balanced.
  if (!retainedEarningsApplied && Math.abs(priorNominalNetDebit) >= 0.001) {
    const debit = priorNominalNetDebit > 0 ? priorNominalNetDebit : 0;
    const credit = priorNominalNetDebit < 0 ? Math.abs(priorNominalNetDebit) : 0;
    totalDebit += debit;
    totalCredit += credit;
    items.push({
      id: 'acc-3200-retained-earnings',
      code: '3200',
      name: 'Retained Earnings (Accumulated Profit)',
      category: 'capital_equity',
      type: 'equity',
      debit,
      credit,
    });
  }

  items.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  const diff = Math.abs(totalDebit - totalCredit);
  const isBalanced = diff < 1.0; // small rounding threshold

  return {
    items,
    totalDebit,
    totalCredit,
    isBalanced,
    diff,
    priorRetainedEarningsClosed: -priorNominalNetDebit,
  };
}

/**
 * Calculates Profit and Loss (Income Statement)
 */
export function calculateProfitAndLoss(
  accounts: AccountHead[],
  vouchers: Voucher[],
  startDate?: string,
  endDate?: string
): ProfitAndLossReport {
  const operatingRevenue: { code: string; name: string; amount: number }[] = [];
  const costOfGoodsSold: { code: string; name: string; amount: number }[] = [];
  const operatingExpenses: { code: string; name: string; amount: number }[] = [];
  const financialExpenses: { code: string; name: string; amount: number }[] = [];

  let totalRevenue = 0;
  let totalCOGS = 0;
  let totalOperatingExpenses = 0;
  let totalFinancialExpenses = 0;

  for (const acc of accounts) {
    const ledger = calculateAccountLedger(acc, vouchers, startDate, endDate);
    // Revenue is normally Credit balance
    if (acc.type === 'revenue') {
      const net = ledger.totalCredit - ledger.totalDebit;
      if (Math.abs(net) > 0) {
        operatingRevenue.push({ code: acc.code, name: acc.name, amount: net });
        totalRevenue += net;
      }
    } else if (acc.type === 'expense') {
      const net = ledger.totalDebit - ledger.totalCredit;
      if (Math.abs(net) > 0) {
        if (acc.category === 'direct_expense') {
          costOfGoodsSold.push({ code: acc.code, name: acc.name, amount: net });
          totalCOGS += net;
        } else if (acc.category === 'financial_expense') {
          financialExpenses.push({ code: acc.code, name: acc.name, amount: net });
          totalFinancialExpenses += net;
        } else {
          operatingExpenses.push({ code: acc.code, name: acc.name, amount: net });
          totalOperatingExpenses += net;
        }
      }
    }
  }

  const grossProfit = totalRevenue - totalCOGS;
  const operatingProfit = grossProfit - totalOperatingExpenses;
  const netProfit = operatingProfit - totalFinancialExpenses;

  return {
    operatingRevenue,
    totalRevenue,
    costOfGoodsSold,
    totalCOGS,
    grossProfit,
    operatingExpenses,
    totalOperatingExpenses,
    operatingProfit,
    financialExpenses,
    totalFinancialExpenses,
    netProfit,
  };
}

/**
 * Automatically calculates and forwards Retained Earnings when a new financial year is activated.
 * - Computes cumulative retained earnings from prior financial years:
 *   Forwarded RE = Base Retained Earnings + sum of all Net Profits of prior closed FYs
 * - Updates the financial years array with `retainedEarningsForwarded`
 * - Synchronizes the Retained Earnings account (3200) opening balance
 */
export function rollForwardRetainedEarningsToFY(
  targetFYId: string,
  financialYears: FinancialYear[],
  accounts: AccountHead[],
  vouchers: Voucher[]
): {
  updatedFYs: FinancialYear[];
  updatedAccounts: AccountHead[];
  forwardedAmount: number;
  prevFYName?: string;
} {
  // Sort financial years chronologically
  const sortedFYs = [...financialYears].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const targetIdx = sortedFYs.findIndex((f) => f.id === targetFYId);
  const targetFY = sortedFYs[targetIdx] || sortedFYs.find((f) => f.isCurrent) || sortedFYs[0];

  // Base opening retained earnings implied by COA (unpolluted by prior roll-forwards)
  const baseRE = getUnpollutedRetainedEarningsOpening(accounts, financialYears);

  let cumulativeRE = baseRE;
  let prevFYName: string | undefined;

  if (targetIdx > 0) {
    prevFYName = sortedFYs[targetIdx - 1].name;
    // Accumulate net profits from all financial years prior to targetFY
    for (let i = 0; i < targetIdx; i++) {
      const priorFY = sortedFYs[i];
      const pnl = calculateProfitAndLoss(accounts, vouchers, priorFY.startDate, priorFY.endDate);
      cumulativeRE += pnl.netProfit;
    }
  }

  // Respect explicit manual override on targetFY if set by the user
  if (targetFY?.isRetainedEarningsManual && typeof targetFY.retainedEarningsForwarded === 'number') {
    cumulativeRE = targetFY.retainedEarningsForwarded;
  }

  // Update targetFY in the financial years list (presented on Balance Sheet & FY Setup only)
  const updatedFYs = financialYears.map((fy) => {
    if (fy.id === targetFYId) {
      return {
        ...fy,
        isCurrent: true,
        retainedEarningsForwarded: cumulativeRE,
      };
    }
    return {
      ...fy,
      isCurrent: false,
    };
  });

  // Clean any previously forwarded profit from Retained Earnings account (3200) so Trial Balance stays clean
  const updatedAccounts = accounts.map((acc) => {
    if (acc.code === '3200' || acc.name.toLowerCase().includes('retained earnings')) {
      return {
        ...acc,
        openingBalance: Math.abs(baseRE),
        openingType: (baseRE >= 0 ? 'credit' : 'debit') as 'credit' | 'debit',
      };
    }
    return acc;
  });

  return {
    updatedFYs,
    updatedAccounts,
    forwardedAmount: cumulativeRE,
    prevFYName,
  };
}

/**
 * Calculates Balance Sheet with Retained Earnings Roll-Forward
 */
export function calculateBalanceSheet(
  accounts: AccountHead[],
  vouchers: Voucher[],
  asOfDate?: string,
  startDate?: string,
  activeFY?: FinancialYear,
  financialYears: FinancialYear[] = []
): BalanceSheetReport {
  const currentAssets: { code: string; name: string; amount: number }[] = [];
  const nonCurrentAssets: { code: string; name: string; amount: number }[] = [];
  const currentLiabilities: { code: string; name: string; amount: number }[] = [];
  const longTermLiabilities: { code: string; name: string; amount: number }[] = [];
  const equityItems: { code: string; name: string; amount: number }[] = [];

  let totalCurrentAssets = 0;
  let totalNonCurrentAssets = 0;
  let totalCurrentLiabilities = 0;
  let totalLongTermLiabilities = 0;
  let totalBaseEquity = 0;

  for (const acc of accounts) {
    if (acc.isSystem && !acc.parentId) continue;

    const ledger = calculateAccountLedger(acc, vouchers, undefined, asOfDate);
    const initial = acc.openingType === 'debit' ? acc.openingBalance : -acc.openingBalance;
    const netDebit = initial + ledger.rows.reduce((sum, r) => sum + (r.debit - r.credit), 0);

    if (acc.type === 'asset') {
      const val = netDebit;
      if (acc.category === 'current_asset') {
        currentAssets.push({ code: acc.code, name: acc.name, amount: val });
        totalCurrentAssets += val;
      } else {
        nonCurrentAssets.push({ code: acc.code, name: acc.name, amount: val });
        totalNonCurrentAssets += val;
      }
    } else if (acc.type === 'liability') {
      const val = -netDebit; // liability normal is credit
      if (acc.category === 'current_liability') {
        currentLiabilities.push({ code: acc.code, name: acc.name, amount: val });
        totalCurrentLiabilities += val;
      } else {
        longTermLiabilities.push({ code: acc.code, name: acc.name, amount: val });
        totalLongTermLiabilities += val;
      }
    } else if (acc.type === 'equity') {
      const isRetainedEarnings = acc.code === '3200' || acc.name.toLowerCase().includes('retained earnings');
      // Retained Earnings is shown in its dedicated Balance Sheet section only
      if (!isRetainedEarnings) {
        const val = -netDebit;
        equityItems.push({ code: acc.code, name: acc.name, amount: val });
        totalBaseEquity += val;
      }
    }
  }

  // Calculate Forwarded Retained Earnings (using unpolluted base COA opening balance)
  const baseRE = getUnpollutedRetainedEarningsOpening(accounts, financialYears);

  let retainedEarningsForwarded = baseRE;
  let priorFYName: string | undefined;

  if (activeFY) {
    if (typeof activeFY.retainedEarningsForwarded === 'number') {
      retainedEarningsForwarded = activeFY.retainedEarningsForwarded;
    } else if (financialYears.length > 0) {
      const sortedFYs = [...financialYears].sort((a, b) => a.startDate.localeCompare(b.startDate));
      const currentIdx = sortedFYs.findIndex((f) => f.id === activeFY.id);
      if (currentIdx > 0) {
        priorFYName = sortedFYs[currentIdx - 1].name;
        let accumulatedPriorProfit = 0;
        for (let i = 0; i < currentIdx; i++) {
          const pFY = sortedFYs[i];
          const pPnl = calculateProfitAndLoss(accounts, vouchers, pFY.startDate, pFY.endDate);
          accumulatedPriorProfit += pPnl.netProfit;
        }
        retainedEarningsForwarded = baseRE + accumulatedPriorProfit;
      }
    }
  }

  // Calculate current year Net Profit to plug into Retained Earnings
  const pnl = calculateProfitAndLoss(accounts, vouchers, startDate || activeFY?.startDate, asOfDate || activeFY?.endDate);
  const retainedEarningsCurrentYear = pnl.netProfit;
  const totalRetainedEarnings = retainedEarningsForwarded + retainedEarningsCurrentYear;

  const totalAssets = totalCurrentAssets + totalNonCurrentAssets;
  const totalLiabilities = totalCurrentLiabilities + totalLongTermLiabilities;
  const totalEquity = totalBaseEquity + totalRetainedEarnings;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  const diff = Math.abs(totalAssets - totalLiabilitiesAndEquity);
  const isBalanced = diff < 1.0;

  return {
    currentAssets,
    totalCurrentAssets,
    nonCurrentAssets,
    totalNonCurrentAssets,
    totalAssets,
    currentLiabilities,
    totalCurrentLiabilities,
    longTermLiabilities,
    totalLongTermLiabilities,
    totalLiabilities,
    equityItems,
    retainedEarningsForwarded,
    retainedEarningsCurrentYear,
    totalRetainedEarnings,
    priorFYName,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced,
    difference: diff,
  };
}

const parseDateUtcMs = (dateStr: string): number | null => {
  const clean = (dateStr || '').trim();
  if (!clean) return null;
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(clean);
  if (isoMatch) {
    return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(clean);
  if (dmyMatch) {
    return Date.UTC(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
  }
  const parsed = Date.parse(clean);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

const getAgingBucketLabel = (diffDays: number): '0-30' | '31-60' | '61-90' | '90+' => {
  if (diffDays <= 30) return '0-30';
  if (diffDays <= 60) return '31-60';
  if (diffDays <= 90) return '61-90';
  return '90+';
};

const isAutoGeneratedVoucher = (v: Voucher): boolean => {
  return (
    v.sourceType === 'sales_invoice' ||
    v.sourceType === 'purchase_invoice' ||
    v.sourceType === 'money_receipt' ||
    v.id.startsWith('vch-auto-') ||
    v.id.startsWith('vch-mr-') ||
    v.voucherNo.startsWith('JV-INV-') ||
    v.voucherNo.startsWith('RV-INV-') ||
    v.voucherNo.startsWith('JV-BILL-') ||
    v.voucherNo.startsWith('PV-BILL-') ||
    v.voucherNo.startsWith('RV-MR-')
  );
};

/**
 * Calculates Accounts Receivable Aging (Customer-wise)
 * Always counts aging days strictly from Sales Invoice Date (inv.date) to As of Date.
 */
export function calculateReceivableAging(
  customers: Customer[],
  salesInvoices: SalesInvoice[],
  todayStr: string = getLocalDateISO(),
  vouchers: Voucher[] = [],
  moneyReceipts: MoneyReceipt[] = []
): AgingBucket[] {
  const localTodayMs = parseDateUtcMs(getLocalDateISO()) ?? Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const asOfMs = parseDateUtcMs(todayStr) ?? localTodayMs;
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  return customers.map(cust => {
    let c0_30 = 0;
    let c31_60 = 0;
    let c61_90 = 0;
    let c90Plus = 0;
    let totalBilled = 0;
    let totalSettled = 0;
    let extraReceived = 0;

    interface OpenItem {
      detailIndex: number;
      sortMs: number;
      sortDate: string;
      diffDays: number;
      amount: number;
    }

    const openItems: OpenItem[] = [];
    const docDetails: AgingDocumentDetail[] = [];

    const openingBal = Number(cust.openingBalance) || 0;
    if (openingBal > 0) {
      totalBilled += openingBal;
      const detailIndex = docDetails.length;
      docDetails.push({
        id: `ob-${cust.id}`,
        docNo: 'Opening Balance',
        docDate: '',
        docType: 'Opening Balance',
        daysAged: 91,
        billedAmount: openingBal,
        settledAmount: 0,
        dueAmount: openingBal,
        bucket: '90+',
      });
      openItems.push({ detailIndex, sortMs: -Infinity, sortDate: '0000-01-01', diffDays: 999, amount: openingBal });
    } else if (openingBal < 0) {
      extraReceived += Math.abs(openingBal);
    }

    const custNameLower = cust.name.trim().toLowerCase();
    const custCompanyLower = (cust.companyName || '').trim().toLowerCase();
    const matchesCustomerMR = (mr: MoneyReceipt) => {
      if (mr.customerId) return mr.customerId === cust.id;
      const mrCust = (mr.customerName || '').trim().toLowerCase();
      return Boolean(mrCust) && (mrCust === custNameLower || (Boolean(custCompanyLower) && mrCust === custCompanyLower));
    };

    const custActiveMRs = moneyReceipts.filter(
      (mr) => mr.status !== 'cancelled' && matchesCustomerMR(mr)
    );
    const consumedMrIds = new Set<string>();

    // Filter recorded invoices on or before asOfDate, counting strictly from Sales Invoice Date (inv.date)
    const custInvoices = salesInvoices.filter(
      (i) => i.customerId === cust.id && i.isRecorded !== false
    );

    for (const inv of custInvoices) {
      const invMs = parseDateUtcMs(inv.date);
      if (invMs === null || invMs > asOfMs) continue;

      const grandTotal = Number(inv.grandTotal) || 0;
      const rawPaidAmt = Number(inv.paidAmount) || 0;

      // Match active Money Receipts specifically linked to this invoice
      const linkedMRs = custActiveMRs.filter(
        (mr) =>
          !consumedMrIds.has(mr.id) &&
          (mr.invoiceId === inv.id ||
            (!mr.invoiceId && Boolean(mr.invoiceNo) && mr.invoiceNo === inv.invoiceNo))
      );

      let totalLinkedMR = 0;
      let linkedMRUpToAsOf = 0;
      for (const mr of linkedMRs) {
        consumedMrIds.add(mr.id);
        const amt = Number(mr.amount) || 0;
        totalLinkedMR += amt;
        const mrMs = parseDateUtcMs(mr.date);
        if (mrMs !== null && mrMs <= asOfMs) {
          linkedMRUpToAsOf += amt;
        }
      }

      // Immediate payment captured directly on the invoice (not from a Money Receipt or manual voucher)
      const immediatePaidOnInv =
        inv.initialPaidAmount !== undefined
          ? Math.max(0, Number(inv.initialPaidAmount) || 0)
          : Math.max(0, rawPaidAmt - totalLinkedMR);
      const settledOnInv = immediatePaidOnInv + linkedMRUpToAsOf;
      const appliedToInv = Math.min(grandTotal, settledOnInv);
      const excessFromInv = Math.max(0, settledOnInv - grandTotal);
      const dueAmt = Math.max(0, grandTotal - appliedToInv);

      // Aging day count ALWAYS uses Sales Invoice Date (inv.date)
      const diffDays = Math.max(0, Math.floor((asOfMs - invMs) / MS_PER_DAY));

      totalBilled += grandTotal;
      totalSettled += settledOnInv;
      if (excessFromInv > 0) {
        extraReceived += excessFromInv;
      }

      const detailIndex = docDetails.length;
      docDetails.push({
        id: inv.id,
        docNo: inv.invoiceNo,
        docDate: inv.date,
        docType: 'Sales Invoice',
        daysAged: diffDays,
        billedAmount: grandTotal,
        settledAmount: appliedToInv,
        dueAmount: dueAmt,
        bucket: dueAmt > 0 ? getAgingBucketLabel(diffDays) : 'settled',
      });

      if (dueAmt > 0) {
        openItems.push({ detailIndex, sortMs: invMs, sortDate: inv.date, diffDays, amount: dueAmt });
      }
    }

    // Collect remaining unlinked / on-account Money Receipts up to asOfDate
    for (const mr of custActiveMRs) {
      if (consumedMrIds.has(mr.id)) continue;
      const mrMs = parseDateUtcMs(mr.date);
      if (mrMs === null || mrMs > asOfMs) continue;
      const mrAmt = Number(mr.amount) || 0;
      if (mrAmt > 0) {
        extraReceived += mrAmt;
        totalSettled += mrAmt;
      }
    }

    const custMrNos = new Set(custActiveMRs.map((m) => m.mrNo.trim().toLowerCase()));

    // Collect manual vouchers affecting customer AR (e.g. Receipt Vouchers, Debit/Credit Notes, manual JVs)
    for (const v of vouchers) {
      if (isAutoGeneratedVoucher(v) || v.id === 'vch-3') continue;
      const vMs = parseDateUtcMs(v.date);
      if (vMs === null || vMs > asOfMs) continue;

      const vPartyLower = (v.partyName || '').trim().toLowerCase();
      const matchesCust =
        (v.partyId === cust.id && (!v.partyType || v.partyType === 'customer')) ||
        v.entries.some(
          (e) => e.subLedgerId === cust.id && (!e.subLedgerType || e.subLedgerType === 'customer')
        ) ||
        (!v.partyId &&
          Boolean(vPartyLower) &&
          (vPartyLower === custNameLower || (Boolean(custCompanyLower) && vPartyLower === custCompanyLower)));
      if (!matchesCust) continue;

      // Avoid double counting only if a manual voucher explicitly mirrors an already-recorded Money Receipt #
      if (v.referenceNo && custMrNos.has(v.referenceNo.trim().toLowerCase())) {
        continue;
      }

      const arEntries = v.entries.filter(
        (e) =>
          (!e.subLedgerId || e.subLedgerId === cust.id) &&
          (!e.subLedgerType || e.subLedgerType === 'customer') &&
          (e.accountCode === '1130' ||
            e.accountId === 'acc-1130' ||
            (e.accountName || '').toLowerCase().includes('accounts receivable') ||
            (e.accountName || '').toLowerCase().includes('trade debtors'))
      );

      const targetEntries =
        arEntries.length > 0
          ? arEntries
          : v.entries.filter((e) => {
              if (e.subLedgerId !== cust.id) return false;
              const code = e.accountCode || '';
              const name = (e.accountName || '').toLowerCase();
              const isOffset =
                code === '1110' ||
                code === '1115' ||
                /^112\d/.test(code) ||
                code === '1150' ||
                code === '2120' ||
                code === '2130' ||
                code === '2140' ||
                code.startsWith('4') ||
                name.includes('cash in hand') ||
                name.includes('petty cash') ||
                name.includes('vat payable') ||
                name.includes('tds') ||
                name.includes('vds');
              return !isOffset;
            });

      let voucherCrTotal = 0;
      for (const entry of targetEntries) {
        if ((entry.credit || 0) > 0) {
          const crAmt = Number(entry.credit) || 0;
          voucherCrTotal += crAmt;
          totalSettled += crAmt;
        }
        if ((entry.debit || 0) > 0) {
          const drAmt = Number(entry.debit) || 0;
          totalBilled += drAmt;
          const diffDays = Math.max(0, Math.floor((asOfMs - vMs) / MS_PER_DAY));
          const detailIndex = docDetails.length;
          docDetails.push({
            id: `${v.id}-${entry.id}`,
            docNo: v.voucherNo,
            docDate: v.date,
            docType: 'Manual Voucher',
            daysAged: diffDays,
            billedAmount: drAmt,
            settledAmount: 0,
            dueAmount: drAmt,
            bucket: getAgingBucketLabel(diffDays),
          });
          openItems.push({ detailIndex, sortMs: vMs, sortDate: v.date, diffDays, amount: drAmt });
        }
      }

      if (voucherCrTotal > 0) {
        let remainingCr = voucherCrTotal;
        if (v.settledDocs && v.settledDocs.length > 0) {
          for (const s of v.settledDocs) {
            if (remainingCr <= 0) break;
            const sNoLower = (s.docNo || '').trim().toLowerCase();
            const targetItem = openItems.find((oi) => {
              const d = docDetails[oi.detailIndex];
              if (!d || oi.amount <= 0) return false;
              return d.id === s.docId || (Boolean(sNoLower) && d.docNo.trim().toLowerCase() === sNoLower);
            });
            if (!targetItem) continue;
            const targetAmt = (Number(s.amount) || 0) > 0 ? Math.min(Number(s.amount), remainingCr) : remainingCr;
            const applied = Math.min(targetItem.amount, targetAmt);
            targetItem.amount = Math.max(0, targetItem.amount - applied);
            remainingCr = Math.max(0, remainingCr - applied);
            const detail = docDetails[targetItem.detailIndex];
            if (detail) {
              detail.settledAmount += applied;
              detail.dueAmount = targetItem.amount;
              detail.bucket = targetItem.amount > 0 ? getAgingBucketLabel(targetItem.diffDays) : 'settled';
            }
          }
        } else {
          const refTokens = (v.referenceNo || v.sourceDocNo || '')
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
          for (const refLower of refTokens) {
            if (remainingCr <= 0) break;
            const targetItem = openItems.find((oi) => {
              const d = docDetails[oi.detailIndex];
              return Boolean(d) && oi.amount > 0 && d.docNo.trim().toLowerCase() === refLower;
            });
            if (!targetItem) continue;
            const applied = Math.min(targetItem.amount, remainingCr);
            targetItem.amount = Math.max(0, targetItem.amount - applied);
            remainingCr = Math.max(0, remainingCr - applied);
            const detail = docDetails[targetItem.detailIndex];
            if (detail) {
              detail.settledAmount += applied;
              detail.dueAmount = targetItem.amount;
              detail.bucket = targetItem.amount > 0 ? getAgingBucketLabel(targetItem.diffDays) : 'settled';
            }
          }
        }
        extraReceived += remainingCr;
      }
    }

    // Apply extraReceived FIFO against oldest open items first (strictly chronological)
    openItems.sort((a, b) => a.sortMs - b.sortMs || a.sortDate.localeCompare(b.sortDate));
    let remainingToApply = extraReceived;

    for (const item of openItems) {
      const applied = Math.min(item.amount, remainingToApply);
      const netRemaining = Math.max(0, item.amount - applied);
      remainingToApply = Math.max(0, remainingToApply - applied);

      const detail = docDetails[item.detailIndex];
      if (detail) {
        detail.settledAmount += applied;
        detail.dueAmount = netRemaining;
        detail.bucket = netRemaining > 0 ? getAgingBucketLabel(item.diffDays) : 'settled';
      }

      if (netRemaining <= 0) continue;

      if (item.diffDays <= 30) {
        c0_30 += netRemaining;
      } else if (item.diffDays <= 60) {
        c31_60 += netRemaining;
      } else if (item.diffDays <= 90) {
        c61_90 += netRemaining;
      } else {
        c90Plus += netRemaining;
      }
    }

    const unappliedCredit = Math.max(0, remainingToApply);
    const totalDue = c0_30 + c31_60 + c61_90 + c90Plus - unappliedCredit;

    docDetails.sort((a, b) => {
      if (!a.docDate && b.docDate) return -1;
      if (a.docDate && !b.docDate) return 1;
      return b.docDate.localeCompare(a.docDate);
    });

    return {
      partyId: cust.id,
      partyCode: cust.code,
      partyName: cust.name,
      phone: cust.phone,
      district: cust.district,
      creditDays: cust.creditDays,
      totalBilled,
      totalSettled,
      unappliedCredit,
      current0_30: c0_30,
      days31_60: c31_60,
      days61_90: c61_90,
      days90Plus: c90Plus,
      totalDue,
      documents: docDetails,
    };
  });
}

/**
 * Calculates Accounts Payable Aging (Vendor-wise)
 * Always counts aging days strictly from Purchase Invoice Date (bill.date) to As of Date.
 */
export function calculatePayableAging(
  vendors: Vendor[],
  purchaseInvoices: PurchaseInvoice[],
  todayStr: string = getLocalDateISO(),
  vouchers: Voucher[] = []
): AgingBucket[] {
  const localTodayMs = parseDateUtcMs(getLocalDateISO()) ?? Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const asOfMs = parseDateUtcMs(todayStr) ?? localTodayMs;
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  return vendors.map(vend => {
    let p0_30 = 0;
    let p31_60 = 0;
    let p61_90 = 0;
    let p90Plus = 0;
    let totalBilled = 0;
    let totalSettled = 0;
    let extraPaid = 0;

    interface OpenItem {
      detailIndex: number;
      sortMs: number;
      sortDate: string;
      diffDays: number;
      amount: number;
    }

    const openItems: OpenItem[] = [];
    const docDetails: AgingDocumentDetail[] = [];

    const openingBal = Number(vend.openingBalance) || 0;
    if (openingBal > 0) {
      totalBilled += openingBal;
      const detailIndex = docDetails.length;
      docDetails.push({
        id: `ob-${vend.id}`,
        docNo: 'Opening Balance',
        docDate: '',
        docType: 'Opening Balance',
        daysAged: 91,
        billedAmount: openingBal,
        settledAmount: 0,
        dueAmount: openingBal,
        bucket: '90+',
      });
      openItems.push({ detailIndex, sortMs: -Infinity, sortDate: '0000-01-01', diffDays: 999, amount: openingBal });
    } else if (openingBal < 0) {
      extraPaid += Math.abs(openingBal);
    }

    // Filter recorded bills on or before asOfDate, counting strictly from Purchase Invoice Date (bill.date)
    const vendBills = purchaseInvoices.filter(
      (b) => b.vendorId === vend.id && b.isRecorded !== false
    );

    for (const bill of vendBills) {
      const billMs = parseDateUtcMs(bill.date);
      if (billMs === null || billMs > asOfMs) continue;

      const grandTotal = Number(bill.grandTotal) || 0;
      const paidAmt =
        bill.initialPaidAmount !== undefined
          ? Math.max(0, Number(bill.initialPaidAmount) || 0)
          : Number(bill.paidAmount) || 0;
      const appliedToBill = Math.min(grandTotal, paidAmt);
      const excessFromBill = Math.max(0, paidAmt - grandTotal);
      const dueAmt = Math.max(0, grandTotal - appliedToBill);

      // Aging day count ALWAYS uses Purchase Invoice Date (bill.date)
      const diffDays = Math.max(0, Math.floor((asOfMs - billMs) / MS_PER_DAY));

      totalBilled += grandTotal;
      totalSettled += paidAmt;
      if (excessFromBill > 0) {
        extraPaid += excessFromBill;
      }

      const detailIndex = docDetails.length;
      docDetails.push({
        id: bill.id,
        docNo: bill.billNo,
        docDate: bill.date,
        docType: 'Purchase Invoice',
        daysAged: diffDays,
        billedAmount: grandTotal,
        settledAmount: appliedToBill,
        dueAmount: dueAmt,
        bucket: dueAmt > 0 ? getAgingBucketLabel(diffDays) : 'settled',
      });

      if (dueAmt > 0) {
        openItems.push({ detailIndex, sortMs: billMs, sortDate: bill.date, diffDays, amount: dueAmt });
      }
    }

    const vendNameLower = vend.name.trim().toLowerCase();

    // Collect manual Payment Vouchers / JVs affecting vendor AP
    for (const v of vouchers) {
      if (isAutoGeneratedVoucher(v) || v.id === 'vch-2') continue;
      const vMs = parseDateUtcMs(v.date);
      if (vMs === null || vMs > asOfMs) continue;

      const vPartyLower = (v.partyName || '').trim().toLowerCase();
      const matchesVend =
        (v.partyId === vend.id && (!v.partyType || v.partyType === 'vendor')) ||
        v.entries.some(
          (e) => e.subLedgerId === vend.id && (!e.subLedgerType || e.subLedgerType === 'vendor')
        ) ||
        (!v.partyId && Boolean(vPartyLower) && vPartyLower === vendNameLower);
      if (!matchesVend) continue;

      const apEntries = v.entries.filter(
        (e) =>
          (!e.subLedgerId || e.subLedgerId === vend.id) &&
          (!e.subLedgerType || e.subLedgerType === 'vendor') &&
          (e.accountCode === '2110' ||
            e.accountId === 'acc-2110' ||
            (e.accountName || '').toLowerCase().includes('accounts payable') ||
            (e.accountName || '').toLowerCase().includes('trade creditors'))
      );

      const targetEntries =
        apEntries.length > 0
          ? apEntries
          : v.entries.filter((e) => {
              if (e.subLedgerId !== vend.id) return false;
              const code = e.accountCode || '';
              const name = (e.accountName || '').toLowerCase();
              const isOffset =
                code === '1110' ||
                code === '1115' ||
                /^112\d/.test(code) ||
                code === '1150' ||
                code === '2120' ||
                code === '2130' ||
                code === '2140' ||
                name.includes('cash in hand') ||
                name.includes('petty cash') ||
                name.includes('vat payable') ||
                name.includes('tds') ||
                name.includes('vds');
              return !isOffset;
            });

      let voucherDrTotal = 0;
      for (const entry of targetEntries) {
        if ((entry.debit || 0) > 0) {
          const drAmt = Number(entry.debit) || 0;
          voucherDrTotal += drAmt;
          totalSettled += drAmt;
        }
        if ((entry.credit || 0) > 0) {
          const crAmt = Number(entry.credit) || 0;
          totalBilled += crAmt;
          const diffDays = Math.max(0, Math.floor((asOfMs - vMs) / MS_PER_DAY));
          const detailIndex = docDetails.length;
          docDetails.push({
            id: `${v.id}-${entry.id}`,
            docNo: v.voucherNo,
            docDate: v.date,
            docType: 'Manual Voucher',
            daysAged: diffDays,
            billedAmount: crAmt,
            settledAmount: 0,
            dueAmount: crAmt,
            bucket: getAgingBucketLabel(diffDays),
          });
          openItems.push({ detailIndex, sortMs: vMs, sortDate: v.date, diffDays, amount: crAmt });
        }
      }

      if (voucherDrTotal > 0) {
        let remainingDr = voucherDrTotal;
        if (v.settledDocs && v.settledDocs.length > 0) {
          for (const s of v.settledDocs) {
            if (remainingDr <= 0) break;
            const sNoLower = (s.docNo || '').trim().toLowerCase();
            const targetItem = openItems.find((oi) => {
              const d = docDetails[oi.detailIndex];
              if (!d || oi.amount <= 0) return false;
              return d.id === s.docId || (Boolean(sNoLower) && d.docNo.trim().toLowerCase() === sNoLower);
            });
            if (!targetItem) continue;
            const targetAmt = (Number(s.amount) || 0) > 0 ? Math.min(Number(s.amount), remainingDr) : remainingDr;
            const applied = Math.min(targetItem.amount, targetAmt);
            targetItem.amount = Math.max(0, targetItem.amount - applied);
            remainingDr = Math.max(0, remainingDr - applied);
            const detail = docDetails[targetItem.detailIndex];
            if (detail) {
              detail.settledAmount += applied;
              detail.dueAmount = targetItem.amount;
              detail.bucket = targetItem.amount > 0 ? getAgingBucketLabel(targetItem.diffDays) : 'settled';
            }
          }
        } else {
          const refTokens = (v.referenceNo || v.sourceDocNo || '')
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
          for (const refLower of refTokens) {
            if (remainingDr <= 0) break;
            const targetItem = openItems.find((oi) => {
              const d = docDetails[oi.detailIndex];
              return Boolean(d) && oi.amount > 0 && d.docNo.trim().toLowerCase() === refLower;
            });
            if (!targetItem) continue;
            const applied = Math.min(targetItem.amount, remainingDr);
            targetItem.amount = Math.max(0, targetItem.amount - applied);
            remainingDr = Math.max(0, remainingDr - applied);
            const detail = docDetails[targetItem.detailIndex];
            if (detail) {
              detail.settledAmount += applied;
              detail.dueAmount = targetItem.amount;
              detail.bucket = targetItem.amount > 0 ? getAgingBucketLabel(targetItem.diffDays) : 'settled';
            }
          }
        }
        extraPaid += remainingDr;
      }
    }

    // Apply extraPaid FIFO against oldest open items first (strictly chronological)
    openItems.sort((a, b) => a.sortMs - b.sortMs || a.sortDate.localeCompare(b.sortDate));
    let remainingToApply = extraPaid;

    for (const item of openItems) {
      const applied = Math.min(item.amount, remainingToApply);
      const netRemaining = Math.max(0, item.amount - applied);
      remainingToApply = Math.max(0, remainingToApply - applied);

      const detail = docDetails[item.detailIndex];
      if (detail) {
        detail.settledAmount += applied;
        detail.dueAmount = netRemaining;
        detail.bucket = netRemaining > 0 ? getAgingBucketLabel(item.diffDays) : 'settled';
      }

      if (netRemaining <= 0) continue;

      if (item.diffDays <= 30) {
        p0_30 += netRemaining;
      } else if (item.diffDays <= 60) {
        p31_60 += netRemaining;
      } else if (item.diffDays <= 90) {
        p61_90 += netRemaining;
      } else {
        p90Plus += netRemaining;
      }
    }

    const unappliedCredit = Math.max(0, remainingToApply);
    const totalDue = p0_30 + p31_60 + p61_90 + p90Plus - unappliedCredit;

    docDetails.sort((a, b) => {
      if (!a.docDate && b.docDate) return -1;
      if (a.docDate && !b.docDate) return 1;
      return b.docDate.localeCompare(a.docDate);
    });

    return {
      partyId: vend.id,
      partyCode: vend.code,
      partyName: vend.name,
      phone: vend.phone,
      district: vend.beftnBranch,
      creditDays: vend.creditDays,
      totalBilled,
      totalSettled,
      unappliedCredit,
      current0_30: p0_30,
      days31_60: p31_60,
      days61_90: p61_90,
      days90Plus: p90Plus,
      totalDue,
      documents: docDetails,
    };
  });
}

export interface MonthlyCashflowPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Jul '25"
  fullLabel: string; // e.g. "July 2025"
  inflow: number;
  outflow: number;
  net: number;
}

export interface MonthlyCashflowSummary {
  months: MonthlyCashflowPoint[];
  totalInflow: number;
  totalOutflow: number;
  netCashflow: number;
  hasActivity: boolean;
  peakInflowMonth: MonthlyCashflowPoint | null;
  peakOutflowMonth: MonthlyCashflowPoint | null;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function buildFiscalYearMonthKeys(startDate?: string, endDate?: string): string[] {
  const parseYm = (str?: string): { y: number; m: number } | null => {
    const match = /^(\d{4})-(\d{2})/.exec((str || '').trim());
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    if (m < 1 || m > 12) return null;
    return { y, m };
  };

  let start = parseYm(startDate);
  let end = parseYm(endDate);

  if (!start || !end) {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const fyStartYear = curM >= 7 ? curY : curY - 1;
    start = { y: fyStartYear, m: 7 };
    end = { y: fyStartYear + 1, m: 6 };
  }

  const keys: string[] = [];
  let y = start.y;
  let m = start.m;
  let guard = 0;

  while ((y < end.y || (y === end.y && m <= end.m)) && guard < 24) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }

  return keys;
}

/**
 * Calculates monthly cash & bank inflows and outflows across the selected Financial Year.
 * Excludes internal Contra transfers between cash/bank accounts.
 */
export function calculateMonthlyCashflow(
  accounts: AccountHead[],
  vouchers: Voucher[],
  activeFY?: FinancialYear
): MonthlyCashflowSummary {
  const monthKeys = buildFiscalYearMonthKeys(activeFY?.startDate, activeFY?.endDate);
  const bucketMap = new Map<string, MonthlyCashflowPoint>();

  for (const key of monthKeys) {
    const [yearStr, monthStr] = key.split('-');
    const yearNum = Number(yearStr);
    const monthIdx = Number(monthStr) - 1;
    const shortYear = yearStr.slice(-2);
    bucketMap.set(key, {
      monthKey: key,
      label: `${SHORT_MONTHS[monthIdx]} '${shortYear}`,
      fullLabel: `${FULL_MONTHS[monthIdx]} ${yearNum}`,
      inflow: 0,
      outflow: 0,
      net: 0,
    });
  }

  const cashBankIds = new Set(
    accounts
      .filter(
        (a) =>
          a.isBankOrCash ||
          a.code === '1110' ||
          a.code === '1115' ||
          /^112\d/.test(a.code || '')
      )
      .map((a) => a.id)
  );

  const hasAutoMr1Voucher = vouchers.some((v) => v.id === 'vch-auto-rv-mr-1');
  const seenVoucherIds = new Set<string>();

  for (const v of vouchers) {
    if (seenVoucherIds.has(v.id)) continue;
    seenVoucherIds.add(v.id);

    if (v.id === 'vch-3' && hasAutoMr1Voucher) continue;
    if (v.type === 'contra') continue;
    if (!v.date) continue;

    if (activeFY?.startDate && v.date < activeFY.startDate) continue;
    if (activeFY?.endDate && v.date > activeFY.endDate) continue;

    const monthKey = v.date.slice(0, 7);
    const bucket = bucketMap.get(monthKey);
    if (!bucket) continue;

    let cashDebit = 0;
    let cashCredit = 0;
    for (const entry of v.entries) {
      if (cashBankIds.has(entry.accountId)) {
        cashDebit += Number(entry.debit) || 0;
        cashCredit += Number(entry.credit) || 0;
      }
    }

    const netCash = cashDebit - cashCredit;
    if (netCash > 0) {
      bucket.inflow += netCash;
    } else if (netCash < 0) {
      bucket.outflow += Math.abs(netCash);
    }
  }

  const months: MonthlyCashflowPoint[] = [];
  let totalInflow = 0;
  let totalOutflow = 0;
  let peakInflowMonth: MonthlyCashflowPoint | null = null;
  let peakOutflowMonth: MonthlyCashflowPoint | null = null;

  for (const key of monthKeys) {
    const pt = bucketMap.get(key)!;
    pt.net = pt.inflow - pt.outflow;
    totalInflow += pt.inflow;
    totalOutflow += pt.outflow;

    if (pt.inflow > 0 && (!peakInflowMonth || pt.inflow > peakInflowMonth.inflow)) {
      peakInflowMonth = pt;
    }
    if (pt.outflow > 0 && (!peakOutflowMonth || pt.outflow > peakOutflowMonth.outflow)) {
      peakOutflowMonth = pt;
    }
    months.push(pt);
  }

  return {
    months,
    totalInflow,
    totalOutflow,
    netCashflow: totalInflow - totalOutflow,
    hasActivity: totalInflow > 0 || totalOutflow > 0,
    peakInflowMonth,
    peakOutflowMonth,
  };
}

