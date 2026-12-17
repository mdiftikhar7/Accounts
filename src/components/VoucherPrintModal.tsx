import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { Voucher, CompanyProfile } from '../types';
import { formatBDT, amountInWordsBDT, formatDateBD } from '../utils/formatters';
import { PdfDownloadButton } from './PdfDownloadButton';
import { ReportPrintButton } from './ReportPrintButton';

interface VoucherPrintModalProps {
  voucher: Voucher | null;
  company: CompanyProfile;
  onClose: () => void;
}

export const VoucherPrintModal: React.FC<VoucherPrintModalProps> = ({
  voucher,
  company,
  onClose,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!voucher) return null;

  const getVoucherTitle = (type: string) => {
    switch (type) {
      case 'journal':
        return 'JOURNAL VOUCHER (জাবেদা ভাউচার)';
      case 'payment':
        return 'PAYMENT / DEBIT VOUCHER (পরিশোধ ভাউচার)';
      case 'receipt':
        return 'RECEIPT / CREDIT VOUCHER (প্রাপ্তি ভাউচার)';
      case 'contra':
        return 'CONTRA VOUCHER (বিপরীত ভাউচার)';
      default:
        return 'VOUCHER';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div ref={printRef} className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 sm:p-10 border border-slate-300 print-container my-auto">
        {/* Modal Action Bar (Hidden on print) */}
        <div className="no-print flex items-center justify-between pb-4 mb-6 border-b border-slate-200">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-md">
              Bangladesh Standard Voucher Format (BAS / BFRS)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`Voucher_${voucher.voucherNo}_${voucher.date}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Voucher_${voucher.voucherNo}_${voucher.date}`}
              orientation="portrait"
              label="Print"
              isModal={true}
            />
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Voucher Paper */}
        <div className="text-slate-900 text-xs">
          {/* Company Header Block - Centered & Balanced */}
          <div className="text-center pb-5 border-b-2 border-slate-900">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950">
              {company.legalName || company.companyName}
            </h1>
            <p className="text-xs text-slate-600 mt-1 max-w-xl mx-auto leading-relaxed">
              {company.address}, {company.city} - {company.postalCode}, Bangladesh
            </p>
            <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-2">
              <span>Phone: <strong className="font-semibold text-slate-800">{company.phone}</strong></span>
              <span>•</span>
              <span>BIN (VAT): <strong className="font-mono text-slate-950 font-bold">{company.binNumber}</strong></span>
              <span>•</span>
              <span>e-TIN: <strong className="font-mono text-slate-950">{company.tinNumber}</strong></span>
            </div>
          </div>

          {/* Voucher Title Badge */}
          <div className="text-center my-4">
            <span className="inline-block px-6 py-1.5 bg-slate-900 text-white font-black text-sm uppercase tracking-widest rounded shadow-xs">
              {getVoucherTitle(voucher.type)}
            </span>
          </div>

          {/* Structured Key-Value Metadata Grid */}
          <div className="border border-slate-300 rounded-lg overflow-hidden mb-5">
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300 bg-slate-50/60">
              {/* Left Column */}
              <div className="p-3.5 space-y-2">
                <div className="flex items-center">
                  <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px]">Voucher No:</span>
                  <span className="font-mono font-black text-slate-950 text-sm tracking-wide bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                    {voucher.voucherNo}
                  </span>
                </div>
                <div className="flex items-center">
                  <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px]">Voucher Type:</span>
                  <span className="font-bold text-slate-900 uppercase">
                    {voucher.type} Voucher
                  </span>
                </div>
                <div className="flex items-start">
                  <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px] shrink-0 pt-0.5">
                    Party / Payee:
                  </span>
                  <span className="font-extrabold text-slate-950 text-sm leading-tight">
                    {voucher.partyName || 'Self / General Ledger Head'}
                  </span>
                </div>
                {voucher.referenceNo && (
                  <div className="flex items-center">
                    <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px]">Ref / MR #:</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {voucher.referenceNo}
                    </span>
                  </div>
                )}
              </div>

              {/* Right Column */}
              <div className="p-3.5 space-y-2">
                <div className="flex items-center">
                  <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px]">Posting Date:</span>
                  <span className="font-mono font-bold text-slate-950 text-xs">
                    {formatDateBD(voucher.date)}
                  </span>
                </div>
                {voucher.bankName && (
                  <div className="flex items-start">
                    <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px] shrink-0 pt-0.5">
                      Bank &amp; Branch:
                    </span>
                    <span className="font-semibold text-slate-900 leading-tight">
                      {voucher.bankName} {voucher.branchName ? `(${voucher.branchName})` : ''}
                    </span>
                  </div>
                )}
                {voucher.chequeNo && (
                  <div className="flex items-center">
                    <span className="w-32 font-bold text-slate-500 uppercase tracking-wide text-[11px]">Cheque / Txn #:</span>
                    <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                      #{voucher.chequeNo} {voucher.chequeDate ? `(Dt: ${formatDateBD(voucher.chequeDate)})` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Debit / Credit Breakdown Table with Fixed Column Proportions */}
          <table className="w-full text-left border-collapse border border-slate-300 mb-5 table-fixed">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-400 font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3 border-r border-slate-300 w-12 text-center">SL</th>
                <th className="py-2.5 px-3 border-r border-slate-300 w-28 text-center">A/C Code</th>
                <th className="py-2.5 px-3 border-r border-slate-300">Head of Account &amp; Particulars</th>
                <th className="py-2.5 px-3 border-r border-slate-300 text-right w-36">Debit (Dr) ৳</th>
                <th className="py-2.5 px-3 text-right w-36">Credit (Cr) ৳</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {voucher.entries.map((entry, idx) => (
                <tr key={entry.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono font-medium text-slate-500 align-top">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-slate-800 text-center align-top">
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] border border-slate-200">
                      {entry.accountCode || '-'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 align-top">
                    <div className="font-bold text-slate-900 text-xs">
                      {entry.accountName || entry.accountId}
                    </div>
                    {entry.description && (
                      <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {entry.description}
                      </div>
                    )}
                    {entry.subLedgerName && (
                      <div className="text-[10px] text-emerald-800 font-semibold mt-1 bg-emerald-50 inline-block px-1.5 py-0.2 rounded border border-emerald-200">
                        Sub-ledger: {entry.subLedgerName} {entry.subLedgerType ? `(${entry.subLedgerType})` : ''}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-right font-mono font-bold text-slate-950 align-top text-xs">
                    {entry.debit > 0 ? (
                      formatBDT(entry.debit, { showSymbol: false, system: company.numberingSystem })
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-950 align-top text-xs">
                    {entry.credit > 0 ? (
                      formatBDT(entry.credit, { showSymbol: false, system: company.numberingSystem })
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                </tr>
              ))}

              {/* Total Row - Bold & Aligned with Data Columns */}
              <tr className="bg-slate-100 font-black border-t-2 border-slate-400">
                <td colSpan={3} className="py-3 px-3 border-r border-slate-300 text-right uppercase tracking-wider text-slate-900">
                  Total (সর্বমোট টাকা):
                </td>
                <td className="py-3 px-3 border-r border-slate-300 text-right font-mono text-slate-950 text-sm">
                  {formatBDT(voucher.totalAmount, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-950 text-sm">
                  {formatBDT(voucher.totalAmount, { symbol: company.currencySymbol, system: company.numberingSystem })}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Amount In Words (Bangladesh Standard Format) */}
          <div className="p-3 bg-slate-50 border border-slate-300 rounded-lg mb-3 flex items-start">
            <span className="w-32 font-bold text-slate-600 shrink-0 uppercase tracking-wide text-[11px] pt-0.5">
              In Words (কথায়):
            </span>
            <span className="font-extrabold text-slate-900 italic leading-relaxed">
              {amountInWordsBDT(voucher.totalAmount)}
            </span>
          </div>

          {/* Narration Block */}
          <div className="p-3 bg-slate-50 border border-slate-300 rounded-lg mb-10 flex items-start">
            <span className="w-32 font-bold text-slate-600 shrink-0 uppercase tracking-wide text-[11px] pt-0.5">
              Narration (বিবরণ):
            </span>
            <span className="text-slate-900 font-medium leading-relaxed">
              {voucher.narration}
            </span>
          </div>

          {/* 4-Tier Bangladesh Standard Signature Matrix with Uniform Spacing */}
          <div className="pt-4 border-t-2 border-slate-300">
            <div className="grid grid-cols-4 gap-4 text-center">
              {/* Box 1 */}
              <div className="flex flex-col justify-end">
                <div className="h-16 flex items-end justify-center pb-2">
                  <span className="text-[11px] font-bold text-slate-800">
                    {voucher.preparedBy || 'Accounts Officer'}
                  </span>
                </div>
                <div className="border-t border-slate-900 pt-1.5">
                  <div className="text-[11px] font-black uppercase text-slate-900 tracking-wider">
                    Prepared By
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    (প্রস্তুতকারী)
                  </div>
                </div>
              </div>

              {/* Box 2 */}
              <div className="flex flex-col justify-end">
                <div className="h-16 flex items-end justify-center pb-2">
                  <span className="text-[11px] font-bold text-slate-800">
                    {voucher.checkedBy || 'Accountant'}
                  </span>
                </div>
                <div className="border-t border-slate-900 pt-1.5">
                  <div className="text-[11px] font-black uppercase text-slate-900 tracking-wider">
                    Checked By
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    (যাচাইকারী)
                  </div>
                </div>
              </div>

              {/* Box 3 */}
              <div className="flex flex-col justify-end">
                <div className="h-16 flex items-end justify-center pb-2">
                  <span className="text-[11px] font-bold text-slate-800">
                    Head of Accounts &amp; Finance
                  </span>
                </div>
                <div className="border-t border-slate-900 pt-1.5">
                  <div className="text-[11px] font-black uppercase text-slate-900 tracking-wider">
                    Verified By
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    (নিরীক্ষক / প্রধান হিসাবরক্ষক)
                  </div>
                </div>
              </div>

              {/* Box 4 */}
              <div className="flex flex-col justify-end">
                <div className="h-16 flex items-end justify-center pb-2">
                  <span className="text-[11px] font-bold text-slate-800">
                    {voucher.approvedBy || 'Managing Director'}
                  </span>
                </div>
                <div className="border-t border-slate-900 pt-1.5">
                  <div className="text-[11px] font-black uppercase text-slate-900 tracking-wider">
                    Approved By
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    (ব্যবস্থাপনা কর্তৃপক্ষ)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 mt-8 font-mono">
            Generated via FinTrix BD ERP System • Certified Bangladesh Double-Entry Accounting Record
          </div>
        </div>
      </div>
    </div>
  );
};
