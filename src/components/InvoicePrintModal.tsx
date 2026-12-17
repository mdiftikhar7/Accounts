import React, { useState, useEffect, useRef } from 'react';
import { X, Landmark } from 'lucide-react';
import { SalesInvoice, PurchaseInvoice, CompanyProfile } from '../types';
import { formatBDT, amountInWordsBDT, formatDateBD } from '../utils/formatters';
import { PdfDownloadButton } from './PdfDownloadButton';
import { ReportPrintButton } from './ReportPrintButton';

interface InvoicePrintModalProps {
  salesInvoice?: SalesInvoice | null;
  purchaseInvoice?: PurchaseInvoice | null;
  company: CompanyProfile;
  onUpdateSalesInvoiceBank?: (invoiceId: string, bankAccountId: string) => void;
  onClose: () => void;
}

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({
  salesInvoice,
  purchaseInvoice,
  company,
  onUpdateSalesInvoiceBank,
  onClose,
}) => {
  const isSales = !!salesInvoice;
  const inv = salesInvoice || purchaseInvoice;
  const companyBankAccounts = company.bankAccounts || [];
  const defaultCompanyBank = companyBankAccounts.find((b) => b.isDefault) || companyBankAccounts[0];

  const resolveInitialBankId = (sInv?: SalesInvoice | null) => {
    if (!sInv) return '';
    if (sInv.selectedBankAccountId !== undefined) return sInv.selectedBankAccountId;
    return defaultCompanyBank?.id || '';
  };

  const [activeBankId, setActiveBankId] = useState<string>(() => resolveInitialBankId(salesInvoice));
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveBankId(resolveInitialBankId(salesInvoice));
  }, [salesInvoice?.id, salesInvoice?.selectedBankAccountId]);

  if (!inv) return null;

  const displayedBank = isSales && activeBankId
    ? companyBankAccounts.find((b) => b.id === activeBankId) ||
      (salesInvoice?.selectedBankAccount?.id === activeBankId ? salesInvoice.selectedBankAccount : undefined)
    : undefined;

  const bankSelectOptions = [...companyBankAccounts];
  if (
    salesInvoice?.selectedBankAccount &&
    salesInvoice.selectedBankAccount.id &&
    !bankSelectOptions.some((b) => b.id === salesInvoice.selectedBankAccount!.id)
  ) {
    bankSelectOptions.push(salesInvoice.selectedBankAccount);
  }

  const handleBankChange = (nextId: string) => {
    setActiveBankId(nextId);
    if (salesInvoice && onUpdateSalesInvoiceBank) {
      onUpdateSalesInvoiceBank(salesInvoice.id, nextId);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div ref={printRef} className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 sm:p-8 border border-slate-300 print-container my-auto">
        {/* Modal Action Bar (Hidden on Print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded">
              {isSales ? 'NBR Form Mushak-6.3 Tax Invoice (কর চালানপত্র)' : 'Vendor Purchase Bill Voucher'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isSales && bankSelectOptions.length > 0 && (
              <div className="h-9 flex items-center space-x-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5">
                <Landmark className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">Print Bank:</span>
                <select
                  value={activeBankId}
                  onChange={(e) => handleBankChange(e.target.value)}
                  className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-none max-w-[210px]"
                  title="Select company bank account to display on printed sales invoice"
                >
                  <option value="">None (Hide Bank Details)</option>
                  {bankSelectOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName} — {b.accountNumber} ({b.branchName || 'Main'})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <PdfDownloadButton
              targetRef={printRef}
              fileName={`${isSales ? 'Tax_Invoice' : 'Purchase_Bill'}_${isSales ? (inv as SalesInvoice).invoiceNo : (inv as PurchaseInvoice).billNo}_${inv.date}`}
              orientation="portrait"
            />
            <ReportPrintButton
              targetRef={printRef}
              fileName={`${isSales ? 'Tax_Invoice' : 'Purchase_Bill'}_${isSales ? (inv as SalesInvoice).invoiceNo : (inv as PurchaseInvoice).billNo}_${inv.date}`}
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

        {/* Printable Tax Invoice Paper */}
        <div className="text-slate-900 text-xs">
          {/* Government / NBR Header for Sales Invoice */}
          {isSales ? (
            <div className="text-center pb-3 border-b-2 border-slate-900">
              <div className="text-[11px] font-bold text-slate-700 uppercase">
                গণপ্রজাতন্ত্রী বাংলাদেশ সরকার, জাতীয় রাজস্ব বোর্ড
              </div>
              <div className="text-[11px] font-bold text-slate-700">
                Government of the People's Republic of Bangladesh • National Board of Revenue
              </div>
              <div className="mt-1">
                <span className="inline-block px-3 py-1 bg-slate-900 text-white font-extrabold text-xs uppercase tracking-wider rounded">
                  কর চালানপত্র (TAX INVOICE) • মূসক-৬.৩ (Mushak 6.3)
                </span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                [বিধি ৪০ এর উপ-বিধি (১) এর দফা (গ) ও দফা (চ) দ্রষ্টব্য]
              </div>
            </div>
          ) : (
            <div className="text-center pb-3 border-b-2 border-slate-900">
              <h2 className="text-lg font-black uppercase text-slate-900">COMMERCIAL PURCHASE BILL &amp; VOUCHER</h2>
              <div className="text-xs text-slate-600">Goods Receipt &amp; Withholding Tax Document</div>
            </div>
          )}

          {/* Seller / Company Details */}
          <div className="grid grid-cols-2 gap-6 my-4 p-3 bg-slate-50/70 border border-slate-200 rounded-lg">
            <div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                {isSales ? 'নিবন্ধনকারী ব্যক্তি/প্রতিষ্ঠানের নাম ও বিবরণ (Seller Info):' : 'ক্রেতা প্রতিষ্ঠান (Buyer Info):'}
              </div>
              <div className="font-extrabold text-sm text-slate-950">{company.legalName || company.companyName}</div>
              <div className="text-slate-600 mt-0.5">{company.address}, {company.city}</div>
              <div className="mt-1 space-y-0.5">
                <div>
                  <span className="font-bold text-slate-700">বিক্রেতার বিআইএন (BIN): </span>
                  <span className="font-mono font-bold text-slate-900">{company.binNumber}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700">ই-টিন (e-TIN): </span>
                  <span className="font-mono text-slate-800">{company.tinNumber}</span>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                {isSales ? 'ক্রেতার নাম ও বিবরণ (Buyer / Customer Info):' : 'সরবরাহকারী (Vendor / Supplier Info):'}
              </div>
              <div className="font-extrabold text-sm text-slate-950">
                {isSales ? (inv as SalesInvoice).customerName : (inv as PurchaseInvoice).vendorName}
              </div>
              <div className="text-slate-600 mt-0.5">
                {isSales ? (inv as SalesInvoice).customerAddress : (inv as PurchaseInvoice).vendorAddress}
              </div>
              <div className="mt-1 space-y-0.5">
                <div>
                  <span className="font-bold text-slate-700">ক্রেতার বিআইএন (BIN): </span>
                  <span className="font-mono font-bold text-slate-900">
                    {isSales ? (inv as SalesInvoice).customerBin || 'Unregistered' : (inv as PurchaseInvoice).vendorBin || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-700">ই-টিন (TIN): </span>
                  <span className="font-mono text-slate-800">
                    {isSales ? (inv as SalesInvoice).customerTin || 'N/A' : (inv as PurchaseInvoice).vendorTin || 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Invoice Document Meta */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-2.5 bg-slate-100 border border-slate-300 rounded-lg mb-4 text-[11px]">
            <div>
              <span className="font-bold text-slate-600">চালান নম্বর (Invoice No): </span>
              <span className="font-mono font-bold text-slate-950">
                {isSales ? (inv as SalesInvoice).invoiceNo : (inv as PurchaseInvoice).billNo}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-600">ইস্যুর তারিখ (Issue Date): </span>
              <span className="font-mono font-bold text-slate-950">{formatDateBD(inv.date)}</span>
            </div>
            <div>
              <span className="font-bold text-slate-600">চালানপত্র/বিল নং (Challan #): </span>
              <span className="font-mono font-bold text-slate-950">{inv.challanNo || 'CH-2025/GEN'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-600">বিলিং মুদ্রা (Currency): </span>
              <span className="font-mono font-bold text-emerald-800">
                {inv.currency || 'BDT'} {inv.currency && inv.currency !== 'BDT' ? `(@ ${inv.exchangeRate} BDT)` : ''}
              </span>
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full text-left border-collapse border border-slate-300 mb-4">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-2 border-r border-slate-300 text-center w-8">ক্র.</th>
                <th className="py-2.5 px-3 border-r border-slate-300">পণ্য বা সেবার বিবরণ (Description)</th>
                <th className="py-2.5 px-3 border-r border-slate-300 text-center w-24 font-black">পরিমাণ (Qty)</th>
                <th className="py-2.5 px-2 border-r border-slate-300 text-center w-14">একক</th>
                <th className="py-2.5 px-2 border-r border-slate-300 text-right w-24">দর ({inv.currencySymbol || '৳'})</th>
                <th className="py-2.5 px-2 border-r border-slate-300 text-right w-28">মূল্য ({inv.currencySymbol || '৳'})</th>
                <th className="py-2.5 px-2 border-r border-slate-300 text-center w-14">মূসক %</th>
                <th className="py-2.5 px-2 text-right w-28">মূসক পরিমাণ ({inv.currencySymbol || '৳'})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {inv.items.map((item, idx) => {
                const currSymbol = inv.currencySymbol || '৳';
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 px-2 border-r border-slate-200 text-center font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-900">
                      {item.description}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono font-black text-sm text-slate-950 bg-slate-50/50">
                      {item.qty}
                    </td>
                    <td className="py-2.5 px-2 border-r border-slate-200 text-center text-slate-600">
                      {item.unit}
                    </td>
                    <td className="py-2.5 px-2 border-r border-slate-200 text-right font-mono text-slate-800">
                      {item.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900">
                      {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-2 border-r border-slate-200 text-center font-mono text-slate-700">
                      {item.vatPercent}%
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900">
                      {item.vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}

              {/* Subtotal, VAT, Grand Total Rows */}
              <tr className="bg-slate-50 border-t-2 border-slate-300 font-semibold">
                <td colSpan={5} className="py-2.5 px-3 border-r border-slate-300 text-right uppercase text-slate-700">
                  মোট করযোগ্য মূল্য (Sub Total):
                </td>
                <td className="py-2.5 px-2 border-r border-slate-300 text-right font-mono font-bold text-slate-950">
                  {inv.currency && inv.currency !== 'BDT' && inv.foreignSubTotal
                    ? `${inv.currencySymbol || ''} ${inv.foreignSubTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : formatBDT(inv.subTotal, { showSymbol: false, system: company.numberingSystem })}
                </td>
                <td className="border-r border-slate-300"></td>
                <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-950">
                  {inv.currency && inv.currency !== 'BDT' && inv.exchangeRate
                    ? `${inv.currencySymbol || ''} ${(inv.totalVat / inv.exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : formatBDT(inv.totalVat, { showSymbol: false, system: company.numberingSystem })}
                </td>
              </tr>

              <tr className="bg-slate-100 font-black border-t border-slate-300 text-sm">
                <td colSpan={5} className="py-3 px-3 border-r border-slate-300 text-right uppercase text-slate-900">
                  সর্বমোট প্রদেয় মূল্য (Grand Total Payable):
                </td>
                <td colSpan={3} className="py-3 px-3 text-right font-mono text-slate-950 text-base">
                  {inv.currency && inv.currency !== 'BDT' && inv.foreignGrandTotal ? (
                    <div>
                      <div>
                        {inv.currencySymbol || ''} {inv.foreignGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {inv.currency}
                      </div>
                      <div className="text-xs font-bold text-emerald-800 font-sans mt-0.5">
                        [Statutory Equivalent: {formatBDT(inv.grandTotal, { symbol: company.currencySymbol, system: company.numberingSystem })} BDT @ {inv.exchangeRate} BDT/{inv.currency}]
                      </div>
                    </div>
                  ) : (
                    formatBDT(inv.grandTotal, { symbol: company.currencySymbol, system: company.numberingSystem })
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Amount In Words */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg mb-4">
            <span className="font-bold text-slate-700">কথায় (Amount in Words): </span>
            <span className="font-bold text-slate-950 italic">
              {amountInWordsBDT(inv.grandTotal)}
            </span>
          </div>

          {/* Payment & Due Status */}
          <div className="grid grid-cols-3 gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg mb-4 text-[11px]">
            <div>
              <span className="font-bold text-slate-600">Payment Status: </span>
              <span className="font-bold uppercase text-emerald-800">{inv.status}</span>
            </div>
            <div>
              <span className="font-bold text-slate-600">Paid Amount: </span>
              <span className="font-mono font-bold text-slate-900">
                {formatBDT(inv.paidAmount, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-600">Balance Due: </span>
              <span className="font-mono font-bold text-rose-700">
                {formatBDT(inv.dueAmount, { symbol: company.currencySymbol, system: company.numberingSystem })}
              </span>
            </div>
          </div>

          {/* Company Bank Payment Details for Sales Invoice */}
          {isSales && displayedBank && (
            <div className="p-3 bg-slate-50/90 border border-slate-300 rounded-lg mb-8 text-[11px]">
              <div className="font-extrabold text-slate-900 uppercase tracking-wider pb-1.5 mb-2 border-b border-slate-200 flex items-center justify-between">
                <span>Bank Payment / Remittance Details (ব্যাংক পেমেন্ট বিবরণ)</span>
                {displayedBank.accountType && (
                  <span className="font-mono text-[10px] font-bold text-slate-600">
                    {displayedBank.accountType}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5">
                <div>
                  <span className="font-bold text-slate-600">Bank Name: </span>
                  <span className="font-bold text-slate-950">{displayedBank.bankName}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-600">Branch: </span>
                  <span className="font-semibold text-slate-900">{displayedBank.branchName || 'Main Branch'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-600">Account Title: </span>
                  <span className="font-bold text-slate-950">{displayedBank.accountName}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-600">Account Number: </span>
                  <span className="font-mono font-black text-slate-950">{displayedBank.accountNumber}</span>
                </div>
                {displayedBank.routingNumber && (
                  <div>
                    <span className="font-bold text-slate-600">Routing No: </span>
                    <span className="font-mono font-semibold text-slate-900">{displayedBank.routingNumber}</span>
                  </div>
                )}
                {displayedBank.swiftCode && (
                  <div>
                    <span className="font-bold text-slate-600">SWIFT Code: </span>
                    <span className="font-mono font-semibold text-slate-900 uppercase">
                      {displayedBank.swiftCode.trim().toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {(!isSales || !displayedBank) && <div className="mb-4" />}

          {/* Authorized Signature Block */}
          <div className="grid grid-cols-2 gap-12 text-center pt-8 border-t border-slate-300">
            <div>
              <div className="border-t border-slate-900 pt-1 text-[11px] font-bold text-slate-700 uppercase">
                Customer / Receiver's Signature &amp; Seal
              </div>
            </div>
            <div>
              <div className="text-slate-900 font-bold mb-1">For {company.companyName}</div>
              <div className="border-t border-slate-900 pt-1 text-[11px] font-bold text-slate-700 uppercase">
                ক্ষমতাপ্রাপ্ত কর্মকর্তার স্বাক্ষর ও সিল (Authorized Officer's Signature &amp; Stamp)
              </div>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 mt-8 font-mono">
            NBR Mushak 6.3 Registered • Generated by FinTrix BD ERP System
          </div>
        </div>
      </div>
    </div>
  );
};
