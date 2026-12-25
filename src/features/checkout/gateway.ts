import { config } from '../../shared/config';

/** Llamadas directas a la pasarela. Fuera de Redux: aquí pasan datos que no se guardan. */
const call = async <T>(path: string, init?: RequestInit) => {
  const response = await fetch(`${config.paymentApiUrl}${path}`, init);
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
