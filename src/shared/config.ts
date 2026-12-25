/** Direcciones fijadas al compilar; ver `vite.config.ts`. */
export const config = {
  apiUrl: process.env.API_URL!,
  paymentApiUrl: process.env.PAYMENT_API_URL!,
  paymentPublicKey: process.env.PAYMENT_PUBLIC_KEY!,
};
