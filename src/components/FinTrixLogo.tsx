import React from 'react';

interface FinTrixLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'light' | 'dark' | 'color';
  showSubtitle?: boolean;
  subtitleText?: string;
  className?: string;
  iconOnly?: boolean;
}

export const FinTrixLogo: React.FC<FinTrixLogoProps> = ({
  size = 'md',
  variant = 'light',
  showSubtitle = true,
  subtitleText = 'ERP • Bangladesh Standard',
  className = '',
  iconOnly = false,
}) => {
  const sizeConfig = {
    sm: {
      img: 'w-7 h-7',
      text: 'text-sm',
      suffix: 'text-[10.5px]',
      sub: 'text-[9px]',
      badge: 'text-[9px] px-1.5 py-0.2',
      gap: 'space-x-2',
    },
    md: {
      img: 'w-10 h-10',
      text: 'text-lg sm:text-xl',
      suffix: 'text-xs sm:text-sm',
      sub: 'text-[10px]',
      badge: 'text-[10px] px-2 py-0.5',
      gap: 'space-x-2.5',
    },
    lg: {
      img: 'w-12 h-12',
      text: 'text-xl sm:text-2xl',
      suffix: 'text-xs sm:text-base',
      sub: 'text-xs',
      badge: 'text-xs px-2.5 py-0.5',
      gap: 'space-x-3',
    },
    xl: {
      img: 'w-16 h-16',
      text: 'text-2xl sm:text-3xl',
      suffix: 'text-sm sm:text-lg',
      sub: 'text-sm',
      badge: 'text-sm px-3 py-1',
      gap: 'space-x-3.5',
    },
  };

  const cfg = sizeConfig[size];
  const isLight = variant === 'light';

  return (
    <div className={`flex items-center ${cfg.gap} select-none ${className}`}>
      {/* Framed Emblem Icon */}
      <div className="relative shrink-0">
        <div
          className={`${cfg.img} relative rounded-lg overflow-hidden bg-[#0b1220] border border-emerald-400/30 shadow-xs flex items-center justify-center p-0.5`}
        >
          <img
            src="/fintrix_logo.jpg"
            alt="FinTrix-Accounts Management System Logo"
            className="w-full h-full object-cover rounded-md"
            onError={(e) => {
              const target = e.currentTarget;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent) {
                parent.innerHTML = `
                  <svg viewBox="0 0 40 40" class="w-full h-full text-emerald-400" fill="currentColor">
                    <path d="M6 8h28v6H14v6h16v6H14v8H6V8z" />
                    <circle cx="32" cy="30" r="4" fill="#3ba384" />
                  </svg>
                `;
              }
            }}
          />
        </div>
      </div>

      {/* Brand Typography */}
      {!iconOnly && (
        <div className="flex flex-col leading-none min-w-0">
          <div className="flex items-baseline flex-wrap gap-y-0.5 leading-tight">
            <span
              className={`font-extrabold tracking-tight ${cfg.text} ${
                isLight ? 'text-white' : 'text-slate-900'
              }`}
            >
              Fin
              <span className={isLight ? 'text-emerald-400' : 'text-emerald-600'}>
                Trix
              </span>
            </span>
            <span
              className={`font-bold tracking-tight ${cfg.suffix} ${
                isLight ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              -Accounts Management System
            </span>
          </div>

          {showSubtitle && (
            <span
              className={`font-medium tracking-wide mt-1 ${cfg.sub} ${
                isLight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {subtitleText}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
