import { config } from '../../shared/config';

/** Llamadas directas a la pasarela. Fuera de Redux: aquí pasan datos que no se guardan. */
const call = async <T>(path: string, init?: RequestInit) => {
  // Sin límite, una pasarela colgada dejaría el pago y el candado tomados.
  const response = await fetch(`${config.paymentApiUrl}${path}`, {
    ...init,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`pasarela ${response.status}`);
  return ((await response.json()) as { data: T }).data;
};

type Document = { acceptance_token: string; permalink: string };

/** Documentos a aceptar. Cada token sirve para un solo cobro. */
export const acceptance = async () => {
  const merchant = await call<{
    presigned_acceptance: Document;
    presigned_personal_data_auth: Document;
  }>(`/merchants/${config.paymentPublicKey}`);
  return {
    acceptanceToken: merchant.presigned_acceptance.acceptance_token,
    acceptanceLink: merchant.presigned_acceptance.permalink,
    personalDataToken: merchant.presigned_personal_data_auth.acceptance_token,
    personalDataLink: merchant.presigned_personal_data_auth.permalink,
  };
};

export type CardData = {
  number: string;
  cvc: string;
  exp_month: string;
  exp_year: string;
  card_holder: string;
};

/** Cambia la tarjeta por un token. Los datos van del navegador a la pasarela, sin pasar por nosotros. */
export const tokenizeCard = async (card: CardData) =>
  (
    await call<{ id: string }>('/tokens/cards', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.paymentPublicKey}`,
      },
      body: JSON.stringify(card),
    })
  ).id;
