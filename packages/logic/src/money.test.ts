import { describe, expect, it } from 'vitest';
import { formatMoney, toMinorUnits } from './money';

describe('reading an amount', () => {
  it.each([
    ['6500.00', 650000n],
    ['6500', 650000n],
    ['0.05', 5n],
    ['0.5', 50n],
    ['-12.30', -1230n],
    ['4298000.00', 429800000n],
    ['9007199254740993.01', 900719925474099301n],
    ['10.100', 1010n],
  ])('reads %s as %s piasters, exactly', (amount, minor) => {
    expect(toMinorUnits(amount)).toBe(minor);
  });

  it.each(['', 'abc', '1,000.00', '1e3', '12.345', '.5', '5.'])('refuses %j', (amount) => {
    expect(toMinorUnits(amount)).toBeNull();
  });

  it('never rounds through a float', () => {
    // 0.1 + 0.2 in floats is 0.30000000000000004.
    expect((toMinorUnits('0.10') ?? 0n) + (toMinorUnits('0.20') ?? 0n)).toBe(30n);
  });
});

describe('showing money', () => {
  it('groups the units and names the currency in Arabic, with Western digits', () => {
    expect(formatMoney({ amount: '6500.00', currency: 'EGP' }, 'ar')).toBe('6,500 ج.م');
    expect(formatMoney({ amount: '4298000.00', currency: 'EGP' }, 'ar')).toBe('4,298,000 ج.م');
  });

  it('names the currency in English', () => {
    expect(formatMoney({ amount: '6500.00', currency: 'EGP' }, 'en')).toBe('6,500 EGP');
  });

  it('shows piasters only when there are any', () => {
    expect(formatMoney({ amount: '12.50', currency: 'EGP' }, 'ar')).toBe('12.50 ج.م');
    expect(formatMoney({ amount: '0.05', currency: 'EGP' }, 'en')).toBe('0.05 EGP');
  });

  it('keeps a number too large for a float exact', () => {
    expect(formatMoney({ amount: '9007199254740993.00', currency: 'EGP' }, 'en')).toBe('9,007,199,254,740,993 EGP');
  });

  it('shows an unknown currency by its code and an unreadable amount as sent', () => {
    expect(formatMoney({ amount: '10.00', currency: 'USD' }, 'ar')).toBe('10 USD');
    expect(formatMoney({ amount: 'n/a', currency: 'EGP' }, 'ar')).toBe('n/a ج.م');
  });

  it('keeps the sign of a negative amount', () => {
    expect(formatMoney({ amount: '-1500.00', currency: 'EGP' }, 'en')).toBe('-1,500 EGP');
  });
});
