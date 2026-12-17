/**
 * Bangladeshi and International financial formatting utilities
 */

export function formatBDT(
  amount: number | undefined | null,
  options?: {
    system?: 'bangladesh' | 'international';
    symbol?: string;
    showSymbol?: boolean;
    decimals?: number;
    parenthesesForNegative?: boolean;
  }
): string {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '৳ 0.00';
  }

  const {
    system = 'bangladesh',
    symbol = '৳',
    showSymbol = true,
    decimals = 2,
    parenthesesForNegative = false,
  } = options || {};

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const fixedStr = absAmount.toFixed(decimals);
  const [integerPart, decimalPart] = fixedStr.split('.');

  let formattedInt = '';

  if (system === 'bangladesh') {
    // Bangladesh numbering: last 3 digits, then groups of 2 (Crore, Lakh, Thousand)
    if (integerPart.length <= 3) {
      formattedInt = integerPart;
    } else {
      const last3 = integerPart.substring(integerPart.length - 3);
      const remaining = integerPart.substring(0, integerPart.length - 3);
      // Group remaining by 2 digits from right to left
      const groups: string[] = [];
      let rem = remaining;
      while (rem.length > 2) {
        groups.unshift(rem.substring(rem.length - 2));
        rem = rem.substring(0, rem.length - 2);
      }
      if (rem.length > 0) {
        groups.unshift(rem);
      }
      formattedInt = groups.join(',') + ',' + last3;
    }
  } else {
    // International standard (groups of 3)
    formattedInt = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const resultNumber = decimals > 0 ? `${formattedInt}.${decimalPart}` : formattedInt;
  const symbolPrefix = showSymbol ? `${symbol} ` : '';

  if (isNegative) {
    if (parenthesesForNegative) {
      return `(${symbolPrefix}${resultNumber})`;
    }
    return `-${symbolPrefix}${resultNumber}`;
  }

  return `${symbolPrefix}${resultNumber}`;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function convertBelowThousand(n: number): string {
  let str = '';
  if (n >= 100) {
    str += ONES[Math.floor(n / 100)] + ' Hundred ';
    n %= 100;
  }
  if (n >= 20) {
    str += TENS[Math.floor(n / 10)] + ' ';
    n %= 10;
  }
  if (n > 0) {
    str += ONES[n] + ' ';
  }
  return str.trim();
}

/**
 * Converts numeric amount to Bangladesh Standard Words (Crore, Lakh, Thousand)
 * e.g., 1,23,45,678.50 -> "Taka One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Fifty Paisa Only"
 */
export function amountInWordsBDT(amount: number): string {
  if (isNaN(amount) || amount === 0) return 'Taka Zero Only';

  const absAmount = Math.abs(amount);
  const integerPart = Math.floor(absAmount);
  const paisa = Math.round((absAmount - integerPart) * 100);

  let num = integerPart;
  let words = '';

  // 1 Crore = 10,000,000
  const crore = Math.floor(num / 10000000);
  num %= 10000000;

  // 1 Lakh = 100,000
  const lakh = Math.floor(num / 100000);
  num %= 100000;

  // 1 Thousand = 1,000
  const thousand = Math.floor(num / 1000);
  num %= 1000;

  const remainder = num;

  if (crore > 0) {
    words += amountInWordsSub(crore) + ' Crore ';
  }
  if (lakh > 0) {
    words += amountInWordsSub(lakh) + ' Lakh ';
  }
  if (thousand > 0) {
    words += amountInWordsSub(thousand) + ' Thousand ';
  }
  if (remainder > 0) {
    words += convertBelowThousand(remainder) + ' ';
  }

  words = words.trim();
  if (!words) words = 'Zero';

  let finalStr = `Taka ${words}`;
  if (paisa > 0) {
    finalStr += ` and ${convertBelowThousand(paisa)} Paisa`;
  }
  finalStr += ' Only';

  if (amount < 0) {
    finalStr = `Minus ${finalStr}`;
  }

  return finalStr;
}

function amountInWordsSub(n: number): string {
  if (n >= 100) {
    return convertBelowThousand(n);
  } else if (n >= 20) {
    const tensPart = TENS[Math.floor(n / 10)];
    const unitPart = ONES[n % 10];
    return `${tensPart} ${unitPart}`.trim();
  } else {
    return ONES[n];
  }
}

export function formatDateBD(dateString: string | undefined): string {
  if (!dateString) return '-';
  try {
    const [year, month, day] = dateString.split('-');
    if (year && month && day) {
      return `${day}/${month}/${year}`;
    }
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB'); // DD/MM/YYYY
  } catch {
    return dateString;
  }
}

/**
 * Returns local calendar date as YYYY-MM-DD without UTC midnight shift
 */
export function getLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds calendar days to a YYYY-MM-DD string safely
 */
export function addDaysToISO(dateStr: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((dateStr || '').trim());
  const baseMs = m
    ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const target = new Date(baseMs + days * 24 * 60 * 60 * 1000);
  const y = target.getUTCFullYear();
  const mon = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${mon}-${day}`;
}

