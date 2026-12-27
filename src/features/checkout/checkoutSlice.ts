import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Amounts, CreateBody, Purchase } from '../../shared/api';

/** Los pasos del flujo de compra; del resultado se regresa al producto. */
export type Step = 'product' | 'card' | 'delivery' | 'summary' | 'result';
export type Buyer = {
  fullName: string;
  email: string;
  phone: string;
  addressLine: string;
  city: string;
  region: string;
  notes?: string;
};
/** Lo único de la tarjeta que se conserva. */
export type Card = { brand: 'VISA' | 'MASTERCARD'; last4: string; installments: number };
export type Notice = 'sold-out' | 'price-changed' | 'offline' | 'card-again';

export type Saved = {
  step: Step;
  productId?: string;
  buyer?: Buyer;
  /** Entrega a medio escribir: nunca cuenta como comprador. */
  draft?: Partial<Buyer>;
  card?: Card;
  create?: { key: string; body: CreateBody };
  purchase?: Purchase & { amounts: Amounts };
  /** Con esta clave guardada puede existir un cobro: no se edita ni se empieza otra compra. */
  paymentKey?: string;
};
export type CheckoutState = Saved & {
  /** Solo en memoria. */
  cardToken?: string;
  notice?: Notice;
  busy: boolean;
};

export const initialCheckout: CheckoutState = { step: 'product', busy: false };

const locked = (state: CheckoutState) => Boolean(state.paymentKey);

const slice = createSlice({
  name: 'checkout',
  initialState: initialCheckout,
  reducers: {
    productChosen: (state, { payload }: PayloadAction<string>) => {
      if (locked(state) || state.busy) return;
      // Los importes de una compra son de su producto.
      if (state.productId !== payload) state.purchase = undefined;
      state.productId = payload;
    },
    stepChanged: (state, { payload }: PayloadAction<Step>) => {
      // Pedir la tarjeta es lo único que el propio envío puede cambiar.
      if (state.busy && payload !== 'card') return;
      if (locked(state) && payload === 'delivery') return;
      // Con un cobro enviado, salir es ir a consultarlo.
      state.step = locked(state) && payload === 'product' ? 'result' : payload;
      state.notice = undefined;
    },
    cardEntered: (state, { payload }: PayloadAction<{ card: Card; token: string }>) => {
      state.card = payload.card;
      state.cardToken = payload.token;
      state.notice = undefined;
      // Con cambios sin confirmar se revisa la entrega: no se cobra con la anterior.
      state.step = locked(state) || (state.buyer && !state.draft) ? 'summary' : 'delivery';
    },
    buyerEntered: (state, { payload }: PayloadAction<Buyer>) => {
      if (locked(state) || state.busy) return;
      // Los importes mostrados vienen de la compra: con otros datos ya no es esa compra.
      state.purchase = undefined;
      state.buyer = payload;
      state.draft = undefined;
      state.step = state.cardToken ? 'summary' : 'card';
    },
    draftChanged: (state, { payload }: PayloadAction<Partial<Buyer>>) => {
      if (locked(state) || state.busy || state.step === 'result') return;
      state.draft = payload;
    },
    createStarted: (state, { payload }: PayloadAction<{ key: string; body: CreateBody }>) => {
      state.create = payload;
      state.purchase = undefined;
    },
    purchaseCreated: (state, { payload }: PayloadAction<NonNullable<Saved['purchase']>>) => {
      state.purchase = payload;
    },
    paymentStarted: (state, { payload }: PayloadAction<string>) => {
      state.paymentKey = payload;
      state.draft = undefined;
      state.step = 'result';
      state.notice = undefined;
    },
    /** La API dice que no hay cobro enviado: se pide la tarjeta y se conserva la clave. */
    cardNeeded: (state) => {
      state.cardToken = undefined;
      state.step = 'card';
      state.notice = 'card-again';
    },
    /** La API rechazó el envío antes de cobrar. */
    paymentRefused: (state) => {
      state.paymentKey = undefined;
      state.cardToken = undefined;
      state.step = 'card';
      state.notice = 'card-again';
    },
    soldOut: (state) => ({ ...initialCheckout, busy: state.busy, notice: 'sold-out' as const }),
    noticed: (state, { payload }: PayloadAction<Notice>) => {
      state.notice = payload;
    },
    createForgotten: (state) => {
      state.create = undefined;
    },
    busyChanged: (state, { payload }: PayloadAction<boolean>) => {
      state.busy = payload;
    },
    /**
     * Estado final: la clave deja de bloquear. Con pago aprobado sobran los datos personales;
     * si no, quedan en memoria para reintentar (nunca en almacenamiento).
     */
    finished: (state, { payload }: PayloadAction<{ approved: boolean }>) => ({
      step: 'result' as const,
      productId: state.productId,
      purchase: state.purchase,
      card: state.card,
      buyer: payload.approved ? undefined : state.buyer,
      busy: false,
    }),
    retried: (state) => ({
      step: 'card' as const,
      productId: state.productId,
      buyer: state.buyer,
      busy: false,
    }),
    closed: () => initialCheckout,
    restored: (state, { payload }: PayloadAction<Saved | undefined>) => {
      // El token vale solo para la tarjeta que se muestra.
      const same =
        payload?.card?.last4 === state.card?.last4 && payload?.card?.brand === state.card?.brand;
      return {
        ...(payload ?? initialCheckout),
        cardToken: same ? state.cardToken : undefined,
        busy: state.busy,
      };
    },
  },
});

export const {
  productChosen,
  stepChanged,
  cardEntered,
  buyerEntered,
  draftChanged,
  createStarted,
  purchaseCreated,
  paymentStarted,
  cardNeeded,
  paymentRefused,
  soldOut,
  noticed,
  createForgotten,
  busyChanged,
  finished,
  retried,
  closed,
  restored,
} = slice.actions;
export const checkoutReducer = slice.reducer;
