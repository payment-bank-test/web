import type { Card } from './checkoutSlice';

export const digits = (value: string) => value.replace(/\D/g, '');

/** Visa empieza por 4; Mastercard, por 51–55 o 2221–2720. */
export const brandOf = (number: string): Card['brand'] | undefined => {
  const value = digits(number);
  if (value.startsWith('4')) return 'VISA';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(value)) return 'MASTERCARD';
  return undefined;
};

export const luhnOk = (number: string) =>
  [...digits(number)].reverse().reduce((sum, digit, index) => {
    const value = Number(digit) * (index % 2 ? 2 : 1);
    return sum + (value > 9 ? value - 9 : value);
  }, 0) %
    10 ===
  0;

/** Mes y año desde `MM/AA`, `MMAA` o `MM/AAAA`. */
export const expiryOf = (value: string) => {
  const match = /^(0[1-9]|1[0-2])\s*\/?\s*(?:20)?(\d{2})$/.exec(value.trim());
  return match ? { month: match[1]!, year: match[2]! } : undefined;
};

/** Sin vencer: la tarjeta sirve hasta el último día de su mes. */
export const expiryOk = (value: string, now = new Date()) => {
  const expiry = expiryOf(value);
  if (!expiry) return false;
  return new Date(2000 + Number(expiry.year), Number(expiry.month)) > now;
};

export const groupDigits = (value: string) =>
  digits(value)
    .slice(0, 19)
    .replace(/(.{4})(?=.)/g, '$1 ');
