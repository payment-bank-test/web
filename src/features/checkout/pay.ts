import type { AppThunk } from '../../app/store';
import { api, problemCode, type CreateBody } from '../../shared/api';
import {
  busyChanged,
  createForgotten,
  createStarted,
  noticed,
  paymentRefused,
  paymentStarted,
  purchaseCreated,
  restored,
  soldOut,
  stepChanged,
  type Buyer,
} from './checkoutSlice';
import { acceptance } from './gateway';
import { exclusively } from './lock';
import { loadState } from './persistence';

/** Sin unidades: se olvida la compra y se vuelve a pedir el catálogo. */
const outOfStock = (): AppThunk => (dispatch) => {
  dispatch(soldOut());
  dispatch(api.util.invalidateTags(['Products']));
};

const bodyFor = (productId: string, buyer: Buyer): CreateBody => ({
  product_id: productId,
  customer: { full_name: buyer.fullName, email: buyer.email, phone: buyer.phone },
  delivery: {
    address_line: buyer.addressLine,
    city: buyer.city,
    region: buyer.region,
    ...(buyer.notes ? { notes: buyer.notes } : {}),
  },
});

/** Crea la compra y envía el cobro, sin poder duplicar ninguno de los dos. */
export const pay =
  (shownTotal: number): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    if (getState().checkout.busy) return;
    dispatch(busyChanged(true));
    try {
      await exclusively(async () => {
        // Otra pestaña pudo adelantarse: manda lo guardado.
        const stored = loadState();
        if (stored?.step === 'result' && getState().checkout.step !== 'result') {
          dispatch(restored(stored));
          return;
        }

        const { productId, buyer, card, cardToken, paymentKey } = getState().checkout;
        if (!card || !cardToken) return void dispatch(stepChanged('card'));

        if (!paymentKey) {
          if (!productId || !buyer) return;
          const body = bodyFor(productId, buyer);
          const previous = stored?.create ?? getState().checkout.create;
          const key =
            previous && JSON.stringify(previous.body) === JSON.stringify(body)
              ? previous.key
              : crypto.randomUUID();
          dispatch(createStarted({ key, body }));

          const created = await dispatch(api.endpoints.createTransaction.initiate({ key, body }));
          if ('error' in created) {
            const code = problemCode(created.error);
            if (code === 'OUT_OF_STOCK') return void dispatch(outOfStock());
            if (code === 'IDEMPOTENCY_KEY_REUSED') dispatch(createForgotten());
            return void dispatch(noticed('offline'));
          }
          const { transaction, access_token } = created.data;
          dispatch(
            purchaseCreated({
              id: transaction.id,
              token: access_token,
              amounts: transaction.amounts,
            }),
          );
          if (transaction.amounts.total_in_cents !== shownTotal) {
            return void dispatch(noticed('price-changed'));
          }
        }

        const purchase = getState().checkout.purchase;
        if (!purchase) return;
        const documents = await acceptance().catch(() => undefined);
        if (!documents) return void dispatch(noticed('offline'));

        const key = paymentKey ?? crypto.randomUUID();
        dispatch(paymentStarted(key));
        const paid = await dispatch(
          api.endpoints.payTransaction.initiate({
            purchase: { id: purchase.id, token: purchase.token },
            key,
            body: {
              payment_method: {
                type: 'CARD',
                card_token: cardToken,
                installments: card.installments,
              },
              acceptance_token: documents.acceptanceToken,
              personal_data_token: documents.personalDataToken,
            },
          }),
        );
        if (!('error' in paid)) return;
        const code = problemCode(paid.error);
        if (code === 'OUT_OF_STOCK') dispatch(outOfStock());
        // Solo un rechazo de la petición asegura que no hubo cobro; el resto se consulta.
        else if (!paymentKey && (code === 'VALIDATION_FAILED' || code === 'INVALID_REQUEST')) {
          dispatch(paymentRefused());
        }
      });
    } finally {
      dispatch(busyChanged(false));
    }
  };
