import { lazy, Suspense, useState } from 'react';
import { ProductPage } from '../features/catalog/ProductPage';
import { useAppSelector } from './store';

// El pago se descarga cuando hace falta: la portada solo lleva lo que pinta.
const CheckoutDialog = lazy(() =>
  import('../features/checkout/CheckoutDialog').then((m) => ({ default: m.CheckoutDialog })),
);
const Summary = lazy(() =>
  import('../features/checkout/Summary').then((m) => ({ default: m.Summary })),
);
const Result = lazy(() =>
  import('../features/checkout/Result').then((m) => ({ default: m.Result })),
);

const Loading = () => (
  <main className="h-dvh animate-pulse bg-surface" aria-busy="true" aria-label="Cargando" />
);

export const App = () => {
  const step = useAppSelector((state) => state.checkout.step);
  // Una vez abierto, el panel sigue montado para poder animar su salida.
  const [opened, setOpened] = useState(false);
  if (step !== 'product' && !opened) setOpened(true);

  if (step === 'summary' || step === 'result') {
    return (
      <Suspense fallback={<Loading />}>{step === 'summary' ? <Summary /> : <Result />}</Suspense>
    );
  }
  return (
    <>
      <ProductPage />
      {opened && (
        <Suspense fallback={null}>
          <CheckoutDialog />
        </Suspense>
      )}
    </>
  );
};
