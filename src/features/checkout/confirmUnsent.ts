import type { AppThunk } from '../../app/store';
import { api, type Purchase } from '../../shared/api';
import { cardNeeded } from './checkoutSlice';
import { exclusively } from './lock';

/**
 * «Sin enviar» puede ser un cobro que todavía va de camino: se espera, se toma el candado de
 * quien esté pagando y se vuelve a preguntar antes de pedir la tarjeta otra vez.
 */
export const confirmUnsent =
  (purchase: Purchase, delayMs = 3_000): AppThunk<Promise<void>> =>
  async (dispatch) => {
    await new Promise((done) => setTimeout(done, delayMs));
    await exclusively(async () => {
      const request = dispatch(
        api.endpoints.transaction.initiate(purchase, { forceRefetch: true, subscribe: false }),
      );
      const { data } = await request;
      if (data && data.status === 'PENDING' && !data.payment_submitted) dispatch(cardNeeded());
    });
  };
