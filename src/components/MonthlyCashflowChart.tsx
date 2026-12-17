import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownLeft, ArrowUpRight, BarChart3, FileSpreadsheet, Plus } from 'lucide-react';
import { AccountHead, CompanyProfile, FinancialYear, Voucher } from '../types';
import { calculateMonthlyCashflow, type MonthlyCashflowPoint } from '../utils/accountingEngine';
import { formatBDT } from '../utils/formatters';

interface MonthlyCashflowChartProps {
  company: CompanyProfile;
  activeFY: FinancialYear | undefined;
  accounts: AccountHead[];
  vouchers: Voucher[];
  onNavigate: (tab: string) => void;
}

type ChartMode = 'bar' | 'area';

function formatCompactCurrency(
  value: number,
  system: 'bangladesh' | 'international',
  symbol: string
): string {
  if (value === 0) return `${symbol}0`;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);

  if (system === 'bangladesh') {
    if (abs >= 10000000) {
      return `${sign}${symbol}${(abs / 10000000).toFixed(abs >= 100000000 ? 0 : 1)}Cr`;
    }
    if (abs >= 100000) {
      return `${sign}${symbol}${(abs / 100000).toFixed(abs >= 1000000 ? 0 : 1)}L`;
    }
    if (abs >= 1000) {
      return `${sign}${symbol}${(abs / 1000).toFixed(0)}K`;
    }
    return `${sign}${symbol}${abs.toFixed(0)}`;
  }

  if (abs >= 1000000) {
    return `${sign}${symbol}${(abs / 1000000).toFixed(1)}M`;
  }
  if (abs >= 1000) {
    return `${sign}${symbol}${(abs / 1000).toFixed(0)}K`;
  }
  return `${sign}${symbol}${abs.toFixed(0)}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlyCashflowPoint }>;
  company: CompanyProfile;
}

const CashflowTooltip: React.FC<CustomTooltipProps> = ({ active, payload, company }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const fmtOpts = {
    system: company.numberingSystem,
    symbol: company.currencySymbol,
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-3 min-w-[215px]">
      <div className="text-xs font-bold text-slate-900 pb-2 mb-2 border-b border-slate-100">
        {point.fullLabel}
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0" aria-hidden="true" />
            <span>Cash Inflow</span>
          </span>
          <span className="font-semibold text-emerald-700 tabular-nums">
            {formatBDT(point.inflow, fmtOpts)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 shrink-0" aria-hidden="true" />
            <span>Cash Outflow</span>
          </span>
          <span className="font-semibold text-rose-700 tabular-nums">
            {formatBDT(point.outflow, fmtOpts)}
          </span>
        </div>
        <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="font-semibold text-slate-700">Net Cashflow</span>
          <span
            className={`font-bold tabular-nums ${
              point.net >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {point.net > 0 ? '+' : ''}
            {formatBDT(point.net, fmtOpts)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const MonthlyCashflowChart: React.FC<MonthlyCashflowChartProps> = ({
  company,
  activeFY,
  accounts,
  vouchers,
  onNavigate,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('bar');

  const summary = useMemo(
    () => calculateMonthlyCashflow(accounts, vouchers, activeFY),
    [accounts, vouchers, activeFY]
  );

  const symbol = company.currencySymbol || '৳';
  const fmtOpts = {
    system: company.numberingSystem,
    symbol,
  };

  return (
    <section
      aria-label="Monthly Cashflow Trend"
      className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5"
    >
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Monthly Cashflow Trend
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
            <span>{activeFY?.name || 'Active Financial Year'}</span>
            <span aria-hidden="true">·</span>
            <span>Cash &amp; Bank Inflows vs. Outflows (Excl. Contra Transfers)</span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setChartMode('bar')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartMode === 'bar'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bars &amp; Net
          </button>
          <button
            type="button"
            onClick={() => setChartMode('area')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartMode === 'area'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Area Trend
          </button>
        </div>
      </div>

      {/* Fiscal Year Cashflow Totals Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-b border-slate-100">
        <div className="flex items-center justify-between sm:block">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Total Cash Inflows</span>
          </div>
          <div className="text-base sm:text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
            {formatBDT(summary.totalInflow, fmtOpts)}
          </div>
          {summary.peakInflowMonth && (
            <div className="hidden sm:block text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Peak: {summary.peakInflowMonth.label} ·{' '}
              {formatCompactCurrency(summary.peakInflowMonth.inflow, company.numberingSystem, symbol)}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between sm:block sm:border-l sm:border-slate-100 sm:pl-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Total Cash Outflows</span>
          </div>
          <div className="text-base sm:text-lg font-extrabold text-rose-700 tabular-nums mt-0.5">
            {formatBDT(summary.totalOutflow, fmtOpts)}
          </div>
          {summary.peakOutflowMonth && (
            <div className="hidden sm:block text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Peak: {summary.peakOutflowMonth.label} ·{' '}
              {formatCompactCurrency(summary.peakOutflowMonth.outflow, company.numberingSystem, symbol)}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between sm:block sm:border-l sm:border-slate-100 sm:pl-4">
          <div className="text-xs font-medium text-slate-500">
            FY Net Cashflow
          </div>
          <div
            className={`text-base sm:text-lg font-extrabold tabular-nums mt-0.5 ${
              summary.netCashflow >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {summary.netCashflow > 0 ? '+' : ''}
            {formatBDT(summary.netCashflow, fmtOpts)}
          </div>
          <div className="hidden sm:block text-[11px] text-slate-500 mt-0.5">
            {summary.netCashflow >= 0 ? 'Net cash surplus across FY' : 'Net cash deficit across FY'}
          </div>
        </div>
      </div>

      {/* Chart Body or Empty State */}
      {!summary.hasActivity ? (
        <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mb-3">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            No cash or bank movements recorded for this fiscal year
          </h3>
          <p className="text-xs text-slate-500 max-w-md mt-1 leading-relaxed">
            Record a Receipt Voucher, Payment Voucher, or Customer Money Receipt dated within{' '}
            <span className="font-semibold text-slate-700">{activeFY?.name || 'the active FY'}</span>{' '}
            to visualize monthly inflows and outflows.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('money_receipt')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Money Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('vouchers')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200/80 text-slate-700 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Record Voucher</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pt-4">
          {/* Compact Inline Legend */}
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1.5 text-xs text-slate-600 mb-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
              <span>Cash Inflows</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-rose-600 inline-block" aria-hidden="true" />
              <span>Cash Outflows</span>
            </span>
            {chartMode === 'bar' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-slate-900 inline-block" aria-hidden="true" />
                <span>Net Cashflow</span>
              </span>
            )}
          </div>

          <div className="w-full h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bar' ? (
                <ComposedChart
                  data={summary.months}
                  margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      formatCompactCurrency(v, company.numberingSystem, symbol)
                    }
                    tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <ReferenceLine y={0} stroke="#cbd5e1" />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={<CashflowTooltip company={company} />}
                  />
                  <Bar
                    dataKey="inflow"
                    name="Cash Inflows"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="outflow"
                    name="Cash Outflows"
                    fill="#e11d48"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net Cashflow"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#0f172a', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#0f172a', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </ComposedChart>
              ) : (
                <AreaChart
                  data={summary.months}
                  margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cashflowInflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="cashflowOutflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e11d48" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      formatCompactCurrency(v, company.numberingSystem, symbol)
                    }
                    tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip content={<CashflowTooltip company={company} />} />
                  <Area
                    type="monotone"
                    dataKey="inflow"
                    name="Cash Inflows"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#cashflowInflowGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="outflow"
                    name="Cash Outflows"
                    stroke="#e11d48"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#cashflowOutflowGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
};
