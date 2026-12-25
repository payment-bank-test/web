import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { config } from './config';

export type Amounts = {
  product_in_cents: number;
  base_fee_in_cents: number;
  delivery_fee_in_cents: number;
  total_in_cents: number;
};
export type Product = {
  id: string;
  name: string;
  description: string;
  image_url: string;
  price_in_cents: number;
  available_units: number;
  checkout: Amounts;
};
export type Transaction = {
  id: string;
  number: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR' | 'VOIDED';
  product_id: string;
  delivery_id: string;
  amounts: Amounts;
  payment_submitted: boolean;
};
export type Delivery = { status: string; city: string; region: string };
export type Purchase = { id: string; token: string };
export type CreateBody = {
  product_id: string;
  customer: { full_name: string; email: string; phone: string };
  delivery: { address_line: string; city: string; region: string; notes?: string };
};
export type PayBody = {
  payment_method: { type: 'CARD'; card_token: string; installments: number };
  acceptance_token: string;
  personal_data_token: string;
};

const data = <T>(response: { data: T }) => response.data;
const withKey = (purchase: Purchase) => ({ 'X-Transaction-Token': purchase.token });

export const api = createApi({
  baseQuery: fetchBaseQuery({
    baseUrl: config.apiUrl,
    timeout: 15_000,
    // Se resuelve al llamar, no al importar: las pruebas sustituyen `fetch`.
    fetchFn: (...args) => fetch(...args),
  }),
  tagTypes: ['Products'],
  endpoints: (build) => ({
    products: build.query<Product[], void>({
      query: () => 'products',
      transformResponse: data<Product[]>,
      providesTags: ['Products'],
    }),
    transaction: build.query<Transaction, Purchase>({
      query: (purchase) => ({
        url: `transactions/${purchase.id}`,
        headers: withKey(purchase),
      }),
      transformResponse: data<Transaction>,
    }),
    delivery: build.query<Delivery, Purchase & { deliveryId: string }>({
      query: (purchase) => ({
        url: `deliveries/${purchase.deliveryId}`,
        headers: withKey(purchase),
      }),
      transformResponse: data<Delivery>,
    }),
    createTransaction: build.mutation<
      { transaction: Transaction; access_token: string },
      { key: string; body: CreateBody }
    >({
      query: ({ key, body }) => ({
        url: 'transactions',
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body,
      }),
      transformResponse: data<{ transaction: Transaction; access_token: string }>,
    }),
    payTransaction: build.mutation<Transaction, { purchase: Purchase; key: string; body: PayBody }>(
      {
        query: ({ purchase, key, body }) => ({
          url: `transactions/${purchase.id}/payment`,
          method: 'POST',
          headers: { ...withKey(purchase), 'Idempotency-Key': key },
          body,
        }),
        transformResponse: data<Transaction>,
      },
    ),
  }),
});

/** Código de la API en un error, si llegó a responder. */
export const problemCode = (error: unknown) =>
  (error as { data?: { code?: string } } | undefined)?.data?.code;
