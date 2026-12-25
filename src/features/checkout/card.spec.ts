import { brandOf, expiryOk, luhnOk } from './card';

describe('tarjeta', () => {
  it.each([
    ['4242424242424242', 'VISA'],
    ['5555555555554444', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['378282246310005', undefined],
    ['', undefined],
  ])('reconoce la franquicia de %s', (number, brand) => expect(brandOf(number)).toBe(brand));

  it('comprueba el dígito de control', () => {
    expect(luhnOk('4242424242424242')).toBe(true);
    expect(luhnOk('4242424242424241')).toBe(false);
  });

  it('acepta el mes en curso y rechaza lo vencido o imposible', () => {
    const now = new Date(2026, 11, 25);
    expect(expiryOk('12/26', now)).toBe(true);
    expect(expiryOk('11/26', now)).toBe(false);
    expect(expiryOk('13/30', now)).toBe(false);
    expect(expiryOk('1230', now)).toBe(true);
    expect(expiryOk('12/2030', now)).toBe(true);
    expect(expiryOk('123', now)).toBe(false);
  });
});
