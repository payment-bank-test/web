/** Una sola pestaña envía o revisa un cobro a la vez. Sin la función del navegador, decide la API. */
export const exclusively = <T>(work: () => Promise<T>) =>
  navigator.locks ? navigator.locks.request('checkout', work) : work();
