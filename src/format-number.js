const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

function trimDecimal(value) {
  return value.toFixed(2).replace(/\.0+$|(?<=\.[0-9]*?)0+$/g, '').replace(/\.$/, '');
}

/**
 * Format resource quantities with compact short-scale suffixes.
 * Examples: 999 -> "999", 1_250 -> "1.25K", 3_000_000 -> "3M".
 * Values are presentation-only; callers should retain the original number.
 */
export function formatCompactNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(number);
  if (number === 0) return '0';

  const sign = number < 0 ? '-' : '';
  const absolute = Math.abs(number);
  if (absolute < 1_000) {
    return sign + new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(absolute);
  }

  let tier = Math.floor(Math.log10(absolute) / 3);
  if (tier >= SUFFIXES.length) {
    return sign + Number(absolute.toExponential(2)).toString();
  }

  let scaled = absolute / (1_000 ** tier);
  const factor = 10 ** (2 - Math.floor(Math.log10(scaled)));
  scaled = Math.round(scaled * factor) / factor;

  // Rounding can push a value such as 999,999 into the next suffix tier.
  if (scaled >= 1_000) {
    tier += 1;
    scaled = 1;
  }

  if (tier >= SUFFIXES.length) {
    return sign + trimDecimal(absolute.toExponential(2));
  }

  return sign + trimDecimal(scaled) + SUFFIXES[tier];
}
