import React, { useRef } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { MoneyReceipt, CompanyProfile } from '../types';
import { formatBDT, amountInWordsBDT, formatDateBD } from '../utils/formatters';
import { PdfDownloadButton } from './PdfDownloadButton';
import { ReportPrintButton } from './ReportPrintButton';

interface MoneyReceiptPrintModalProps {
  receipt: MoneyReceipt | null;
  company: CompanyProfile;
  onClose: () => void;
}

export const MoneyReceiptPrintModal: React.FC<MoneyReceiptPrintModalProps> = ({
  receipt,
  company,
  onClose,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!receipt) return null;

  const getPaymentModeLabel = (mode: string) => {
    switch (mode) {
      case 'cash':
        return 'Cash (নগদ)';
      case 'cheque':
        return 'Bank Cheque (ব্যাংক চেক)';
      case 'bank':
        return 'Bank Deposit (ব্যাংক জমা)';
      case 'beftn':
        return 'BEFTN Electronic Transfer';
      case 'rtgs':
        return 'RTGS Real-Time Transfer';
      case 'npsb':
        return 'NPSB Instant Transfer';
      case 'bkash':
        return 'bKash Mobile Banking';
      case 'nagad':
        return 'Nagad Mobile Banking';
      case 'rocket':
        return 'Rocket Mobile Banking';
      default:
        return mode.toUpperCase();
    }
  };

  const inWords = receipt.amountInWords || amountInWordsBDT(receipt.amount);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div ref={printRef} className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 sm:p-10 border border-slate-300 print-container my-auto">
        {/* Modal Action Bar (Hidden on print) */}
        <div className="no-print flex items-center justify-between pb-4 mb-6 border-b border-slate-200">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-md flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-700" />
              Official Commercial Money Receipt (মানি রিসিট)
            </span>
            {receipt.status === 'cancelled' && (
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800 bg-rose-100 px-2 py-0.5 rounded-md">
                CANCELLED (বাতিলকৃত)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`Money_Receipt_${receipt.mrNo}_${receipt.date}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`Money_Receipt_${receipt.mrNo}_${receipt.date}`}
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

        {/* Printable Money Receipt Paper */}
        <div className="text-slate-900 text-xs bg-white relative">
          {/* Watermark if Cancelled */}
          {receipt.status === 'cancelled' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-15">
              <span className="text-7xl font-black text-rose-600 uppercase tracking-widest rotate-[-30deg]">
                CANCELLED
              </span>
            </div>
          )}

          {/* Company Header Block */}
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950">
              {company.legalName || company.companyName}
            </h1>
            <p className="text-xs text-slate-600 mt-1 max-w-xl mx-auto leading-relaxed">
              {company.address}, {company.city} - {company.postalCode}, Bangladesh
            </p>
            <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mt-2">
              <span>Phone: <strong className="font-semibold text-slate-800">{company.phone}</strong></span>
              <span>•</span>
              <span>Email: <strong className="font-semibold text-slate-800">{company.email}</strong></span>
              <span>•</span>
              <span>BIN: <strong className="font-mono text-slate-950 font-bold">{company.binNumber}</strong></span>
              <span>•</span>
              <span>e-TIN: <strong className="font-mono text-slate-950">{company.tinNumber}</strong></span>
            </div>
          </div>

          {/* Receipt Title & Serial No Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between my-4 gap-3 bg-slate-100/80 p-3 rounded-lg border border-slate-200">
            <div className="flex items-center space-x-2">
              <span className="px-3.5 py-1 bg-slate-900 text-white font-black text-xs uppercase tracking-widest rounded shadow-2xs">
                MONEY RECEIPT (মানি রিসিট)
              </span>
              {receipt.linkedVoucherNo && (
                <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                  Ref RV: {receipt.linkedVoucherNo}
                </span>
              )}
            </div>

            <div className="flex items-center space-x-4 text-xs">
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">MR No:</span>
                <span className="font-mono font-black text-slate-950 bg-white px-2.5 py-1 rounded border border-slate-300">
                  {receipt.mrNo}
                </span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">Date:</span>
                <span className="font-mono font-bold text-slate-900 bg-white px-2.5 py-1 rounded border border-slate-300">
                  {formatDateBD(receipt.date)}
                </span>
              </div>
            </div>
          </div>

          {/* Body Lines - Official Bangladesh Legal Style */}
          <div className="border border-slate-300 rounded-lg p-5 space-y-3.5 bg-slate-50/40 text-xs">
            {/* Payer */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                Received with thanks from:
              </span>
              <div className="flex-1 font-bold text-slate-950 text-sm">
                <span>{receipt.customerName}</span>
                {(receipt.customerAddress || receipt.customerPhone || receipt.customerBin) && (
                  <p className="text-[11px] font-normal text-slate-600 mt-0.5">
                    {receipt.customerAddress && <span>{receipt.customerAddress} </span>}
                    {receipt.customerPhone && <span>· Mob: {receipt.customerPhone} </span>}
                    {receipt.customerBin && <span>· BIN: <strong className="font-mono">{receipt.customerBin}</strong></span>}
                  </p>
                )}
              </div>
            </div>

            {/* Sum of Taka */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                A sum of Taka (টাকার পরিমাণ):
              </span>
              <div className="flex-1 flex items-baseline space-x-2">
                <span className="font-mono font-black text-slate-950 text-base bg-emerald-50 text-emerald-950 px-2.5 py-0.5 rounded border border-emerald-300">
                  {formatBDT(receipt.amount)}
                </span>
              </div>
            </div>

            {/* In Words */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                In Words (কথায়):
              </span>
              <div className="flex-1 italic font-semibold text-slate-900 bg-white p-2 rounded border border-slate-200">
                &ldquo;{inWords}&rdquo;
              </div>
            </div>

            {/* Payment Mode & Bank / Cheque Details */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                By Mode of Payment:
              </span>
              <div className="flex-1 text-slate-800 space-y-1">
                <span className="font-bold text-slate-950 bg-slate-200/80 px-2 py-0.5 rounded text-[11px]">
                  {getPaymentModeLabel(receipt.paymentMode)}
                </span>

                {receipt.paymentMode === 'cheque' && (
                  <div className="text-[11px] text-slate-700 bg-white p-2 rounded border border-slate-200 grid grid-cols-2 gap-2 mt-1.5">
                    <div>
                      <span className="text-slate-500">Cheque No:</span>{' '}
                      <strong className="font-mono text-slate-950">{receipt.chequeNo || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Cheque Date:</span>{' '}
                      <strong className="font-mono text-slate-950">{formatDateBD(receipt.chequeDate)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Cheque Type:</span>{' '}
                      <strong className="text-slate-950">
                        {receipt.chequeType === 'ac_payee' ? 'Account Payee (A/C Payee)' : 'Bearer / Cash'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Drawn on Bank:</span>{' '}
                      <strong className="text-slate-950">
                        {receipt.payerBankName || 'N/A'}{receipt.payerBranchName ? ` (${receipt.payerBranchName})` : ''}
                      </strong>
                    </div>
                  </div>
                )}

                {(receipt.paymentMode === 'beftn' || receipt.paymentMode === 'rtgs' || receipt.paymentMode === 'npsb') && (
                  <div className="text-[11px] text-slate-700 bg-white p-2 rounded border border-slate-200 grid grid-cols-2 gap-2 mt-1.5">
                    <div>
                      <span className="text-slate-500">Electronic Txn ID:</span>{' '}
                      <strong className="font-mono text-slate-950">{receipt.transactionId || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Originating Bank:</span>{' '}
                      <strong className="text-slate-950">{receipt.payerBankName || 'Electronic Transfer'}</strong>
                    </div>
                  </div>
                )}

                {(receipt.paymentMode === 'bkash' || receipt.paymentMode === 'nagad' || receipt.paymentMode === 'rocket') && (
                  <div className="text-[11px] text-slate-700 bg-white p-2 rounded border border-slate-200 grid grid-cols-2 gap-2 mt-1.5">
                    <div>
                      <span className="text-slate-500">Sender Wallet / Mob:</span>{' '}
                      <strong className="font-mono text-slate-950">{receipt.mfsSenderNumber || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Transaction ID (TrxID):</span>{' '}
                      <strong className="font-mono text-slate-950">{receipt.transactionId || 'N/A'}</strong>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Deposited To Bank / Cash Account */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                Deposited To Account:
              </span>
              <div className="flex-1 font-semibold text-slate-900">
                <span>{receipt.bankAccountName}</span>
              </div>
            </div>

            {/* Purpose / Invoice Reference */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 pb-2 border-b border-slate-200/80">
              <span className="text-slate-500 font-bold uppercase tracking-wider shrink-0 w-48 text-[11px]">
                On Account of (বাবদ):
              </span>
              <div className="flex-1 text-slate-900">
                {receipt.invoiceNo ? (
                  <span className="font-bold text-slate-950">
                    Settlement against Sales Invoice # <span className="font-mono">{receipt.invoiceNo}</span>
                  </span>
                ) : (
                  <span className="font-medium">
                    {receipt.receiptType === 'advance'
                      ? 'Advance Payment against Order (অগ্রিম গ্রহণ)'
                      : receipt.receiptType === 'security_deposit'
                      ? 'Security Deposit (জামানত গ্রহণ)'
                      : 'General Trade Collection'}
                  </span>
                )}
                {receipt.narration && (
                  <p className="text-[11px] text-slate-600 mt-1 italic">
                    Note: {receipt.narration}
                  </p>
                )}
              </div>
            </div>

            {/* Financial Deductions Summary Table (if any deductions exist) */}
            {((receipt.taxDeducted ?? 0) > 0 || (receipt.vatDeducted ?? 0) > 0 || (receipt.discountAllowed ?? 0) > 0) && (
              <div className="pt-1">
                <span className="text-slate-500 font-bold uppercase tracking-wider block mb-1 text-[11px]">
                  Settlement & Withholding Breakdown:
                </span>
                <div className="bg-white rounded border border-slate-300 p-2 text-[11px] grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <span className="text-slate-500 block">Gross Bill Amount:</span>
                    <strong className="font-mono text-slate-950">{formatBDT(receipt.amount)}</strong>
                  </div>
                  {(receipt.taxDeducted ?? 0) > 0 && (
                    <div>
                      <span className="text-slate-500 block">Less AIT/TDS Deducted:</span>
                      <strong className="font-mono text-rose-700">-{formatBDT(receipt.taxDeducted)}</strong>
                    </div>
                  )}
                  {(receipt.vatDeducted ?? 0) > 0 && (
                    <div>
                      <span className="text-slate-500 block">Less VDS Deducted:</span>
                      <strong className="font-mono text-rose-700">-{formatBDT(receipt.vatDeducted)}</strong>
                    </div>
                  )}
                  {(receipt.discountAllowed ?? 0) > 0 && (
                    <div>
                      <span className="text-slate-500 block">Less Discount Allowed:</span>
                      <strong className="font-mono text-purple-700">-{formatBDT(receipt.discountAllowed)}</strong>
                    </div>
                  )}
                  <div className="col-span-2 sm:col-span-4 border-t border-slate-200 pt-1.5 flex justify-between items-center font-bold">
                    <span className="text-slate-700">Net Cash/Bank Credited:</span>
                    <span className="font-mono text-emerald-800 text-xs">{formatBDT(receipt.netAmount)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Legal Disclaimer */}
          <div className="mt-4 p-2.5 bg-slate-50 rounded border border-slate-200 text-[10px] text-slate-600 leading-relaxed flex items-start space-x-2">
            <span className="font-bold text-slate-700 shrink-0">Note:</span>
            <span>
              Receipt is valid subject to encashment of cheque/pay-order in clearing. For queries regarding this receipt, please contact accounts department at {company.phone}. This is an official computer generated Money Receipt from FinTrix Financial OS.
            </span>
          </div>

          {/* 3-Column Signatures Block */}
          <div className="grid grid-cols-3 gap-6 pt-16 pb-4 mt-8 text-center text-xs border-t border-slate-200">
            <div>
              <div className="border-t border-slate-400 pt-1.5 w-4/5 mx-auto">
                <span className="font-bold text-slate-900 block">{receipt.preparedBy || 'Accounts Officer'}</span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Prepared By (আদায়কারী)</span>
              </div>
            </div>

            <div>
              <div className="border-t border-slate-400 pt-1.5 w-4/5 mx-auto">
                <span className="font-bold text-slate-900 block">Verified & Audited</span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Checked By (যাচাইকারী)</span>
              </div>
            </div>

            <div>
              <div className="border-t border-slate-400 pt-1.5 w-4/5 mx-auto">
                <span className="font-bold text-slate-900 block">{receipt.approvedBy || company.legalName}</span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Authorized Signature & Seal</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
