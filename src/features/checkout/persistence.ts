import type { CheckoutState, Saved } from './checkoutSlice';

export const STORAGE_KEY = 'checkout';
const VERSION = 1;
const DAY = 24 * 3_600_000;

const expired = (savedAt: number, paying: boolean) =>
  Date.now() - savedAt > (paying ? 7 * DAY : DAY);

/** Lo guardado; lo ilegible, de otra versión o caducado se borra del navegador. */
export const loadState = (): Saved | undefined => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return undefined;
    try {
      const { version, savedAt, ...saved } = JSON.parse(raw);
      if (version === VERSION && !expired(savedAt, Boolean(saved.paymentKey))) {
        return saved as Saved;
      }
    } catch {
      // Ilegible: se borra igual que lo caducado.
    }
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento no hay nada que leer.
  }
  return undefined;
};

/** Se escriben los campos uno a uno: nada nuevo se guarda sin decidirlo. */
export const saveState = (state: CheckoutState) => {
  const { step, productId, buyer, card, create, purchase, paymentKey } = state;
  // Con el cobro enviado o ya resuelto no hacen falta en el navegador.
  const personal = paymentKey || step === 'result' ? {} : { buyer, create };
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: VERSION,
        savedAt: Date.now(),
        step,
        productId,
        ...personal,
        card,
        purchase,
        paymentKey,
      }),
    );
  } catch {
    // Sin almacenamiento la compra sigue en memoria.
  }
};
