import React from 'react';
import { Calendar, CheckCircle2, ChevronRight, Filter, RotateCcw } from 'lucide-react';
import { FinancialYear } from '../../types';
import { formatDateBD, getLocalDateISO } from '../../utils/formatters';

interface ReportFinancialYearBarProps {
  activeFY: FinancialYear | undefined;
  financialYears?: FinancialYear[];
  onSelectFY?: (id: string) => void;
  asOfDate?: string;
  onAsOfDateChange?: (date: string) => void;
  onResetAsOfDate?: () => void;
  preferTodayPreset?: boolean;
  startDate?: string;
  endDate?: string;
  onDateChange?: (start: string, end: string) => void;
  mode?: 'asOf' | 'range' | 'info';
  reportTitle?: string;
}

export const ReportFinancialYearBar: React.FC<ReportFinancialYearBarProps> = ({
  activeFY,
  financialYears = [],
  onSelectFY,
  asOfDate,
  onAsOfDateChange,
  onResetAsOfDate,
  preferTodayPreset = false,
  startDate,
  endDate,
  onDateChange,
  mode = 'range',
  reportTitle,
}) => {
  const fyStart = activeFY?.startDate || '2025-07-01';
  const fyEnd = activeFY?.endDate || '2026-06-30';
  const startYear = parseInt(fyStart.substring(0, 4), 10);
  const nextYear = startYear + 1;

  // Standard BD Fiscal quarters: July-Sept (Q1), Oct-Dec (Q2), Jan-Mar (Q3), Apr-Jun (Q4)
  const quarters = [
    { label: 'Full Year', start: fyStart, end: fyEnd },
    { label: 'Q1 (Jul-Sep)', start: `${startYear}-07-01`, end: `${startYear}-09-30` },
    { label: 'Q2 (Oct-Dec)', start: `${startYear}-10-01`, end: `${startYear}-12-31` },
    { label: 'Q3 (Jan-Mar)', start: `${nextYear}-01-01`, end: `${nextYear}-03-31` },
    { label: 'Q4 (Apr-Jun)', start: `${nextYear}-04-01`, end: fyEnd },
  ];

  return (
    <div className="no-print bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-3.5 transition-all">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-3.5 border-b border-slate-100">
        {/* Left: Financial Year Overview & Context */}
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="text-sm font-black text-slate-900 tracking-tight">
                {activeFY?.name || 'FY 2025-2026'}
              </span>
              {activeFY?.isCurrent ? (
                <span className="inline-flex items-center text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300/80 px-2.5 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                  Active Accounting Period
                </span>
              ) : (
                <span className="inline-flex items-center text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-300/80 px-2.5 py-0.5 rounded-full">
                  Archived / Closed Period
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 font-mono mt-0.5 flex items-center space-x-2">
              <span>Fiscal Window:</span>
              <span className="font-semibold text-slate-700">{formatDateBD(fyStart)}</span>
              <span className="text-slate-400">to</span>
              <span className="font-semibold text-slate-700">{formatDateBD(fyEnd)}</span>
            </div>
          </div>
        </div>

        {/* Right: Change Financial Year Dropdown */}
        {financialYears.length > 0 && onSelectFY && (
          <div className="flex items-center space-x-2.5 self-start lg:self-auto bg-slate-50/80 p-1.5 rounded-xl border border-slate-200">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider pl-1 shrink-0">
              Change FY:
            </label>
            <select
              value={activeFY?.id || ''}
              onChange={(e) => onSelectFY(e.target.value)}
              className="text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer shadow-2xs"
            >
              {financialYears.map((fy) => (
                <option key={fy.id} value={fy.id}>
                  {fy.name} {fy.isCurrent ? '★ (Active)' : ''} ({fy.startDate.substring(0, 4)} - {fy.endDate.substring(0, 4)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Date Filter Controls based on Mode */}
      {mode === 'range' && onDateChange && startDate !== undefined && endDate !== undefined && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs pt-0.5">
          {/* Quick Quarter Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1 flex items-center">
              <Filter className="w-3.5 h-3.5 mr-1 text-slate-400" /> Presets:
            </span>
            {quarters.map((q) => {
              const isSelected = startDate === q.start && endDate === q.end;
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => onDateChange(q.start, q.end)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200/80'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          {/* Date Range Inputs */}
          <div className="flex items-center space-x-2 shrink-0">
            <div className="flex items-center space-x-1.5">
              <span className="text-[11px] font-bold text-slate-600">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => onDateChange(e.target.value, endDate)}
                className="h-9 text-xs font-medium border border-slate-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <span className="text-slate-400 font-bold">—</span>
            <div className="flex items-center space-x-1.5">
              <span className="text-[11px] font-bold text-slate-600">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => onDateChange(startDate, e.target.value)}
                className="h-9 text-xs font-medium border border-slate-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onDateChange(fyStart, fyEnd)}
              className="h-9 px-2.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-lg transition flex items-center justify-center cursor-pointer"
              title="Reset to Full Financial Year"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              <span className="text-[11px] font-bold">Reset</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'asOf' && onAsOfDateChange && asOfDate !== undefined && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1 flex items-center">
              <Filter className="w-3.5 h-3.5 mr-1 text-slate-400" /> Presets:
            </span>
            {preferTodayPreset ? (
              <>
                <button
                  type="button"
                  onClick={() => onAsOfDateChange(getLocalDateISO())}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    asOfDate === getLocalDateISO()
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200/80'
                  }`}
                >
                  Today ({formatDateBD(getLocalDateISO())})
                </button>
                <button
                  type="button"
                  onClick={() => onAsOfDateChange(fyEnd)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    asOfDate === fyEnd
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200/80'
                  }`}
                >
                  Fiscal Year-End Closing ({formatDateBD(fyEnd)})
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onAsOfDateChange(fyEnd)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    asOfDate === fyEnd
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200/80'
                  }`}
                >
                  Fiscal Year-End Closing ({formatDateBD(fyEnd)})
                </button>
                <button
                  type="button"
                  onClick={() => onAsOfDateChange(getLocalDateISO())}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    asOfDate === getLocalDateISO()
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200/80'
                  }`}
                >
                  Today
                </button>
              </>
            )}
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <label className="text-xs font-bold text-slate-700">As of Date:</label>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => onAsOfDateChange(e.target.value)}
              className="h-9 text-xs font-medium border border-slate-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (onResetAsOfDate) {
                  onResetAsOfDate();
                } else if (preferTodayPreset) {
                  onAsOfDateChange(getLocalDateISO());
                } else {
                  onAsOfDateChange(fyEnd);
                }
              }}
              className="h-9 px-2.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-lg transition flex items-center justify-center cursor-pointer"
              title={preferTodayPreset || onResetAsOfDate ? 'Reset to Today / Default Date' : 'Reset to FY Closing Date'}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              <span className="text-[11px] font-bold">Reset</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
