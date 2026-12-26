import { useEffect, useState, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { api, problemCode, type Purchase } from '../../shared/api';
import { Button } from '../../shared/Button';
import { money } from '../../shared/format';
import { Bag } from '../catalog/Bag';
import { originOf } from '../catalog/origin';
import { BrandLogo } from './BrandLogo';
import { closed, finished, retried } from './checkoutSlice';
import { confirmUnsent } from './confirmUnsent';

const Screen = ({
  icon,
  tone,
  title,
  text,
  rows,
  action,
}: {
  icon: string;
  tone: string;
  title: string;
  text: string;
  rows?: [string, ReactNode][];
  action?: ReactNode;
}) => {
  const productId = useAppSelector((state) => state.checkout.productId);
  const { data: products } = api.useProductsQuery();
  const product = products?.find((item) => item.id === productId);
  const origin = product && originOf(product);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col items-center px-5 py-3 text-center">
      <div className="h-44 pt-4">
        {origin && <Bag origin={origin.name} color={origin.color} className="h-full" />}
      </div>
      <div aria-live="polite" className="contents">
        <h1 className="mt-6 flex items-center gap-2 font-display text-3xl">
          <span
            className={`flex size-8 items-center justify-center rounded-full font-sans text-lg text-card ${tone}`}
            aria-hidden="true"
          >
            {icon}
          </span>
          {title}
        </h1>
        <p className="mt-2 max-w-xs text-sm text-soft">{text}</p>
      </div>
      {rows && (
        <dl className="mt-4 w-full divide-y divide-line rounded-3xl bg-card px-4 text-left text-sm shadow-lg shadow-ink/5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 py-3">
              <dt className="text-soft">{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-auto w-full pt-4">{action}</div>
    </main>
  );
};

/** Solo pinta lo que la API responde después de abrir la pantalla, nunca lo guardado. */
const Outcome = ({ purchase }: { purchase: Purchase }) => {
  const dispatch = useAppDispatch();
  const { productId, card } = useAppSelector((state) => state.checkout);
  const [openedAt] = useState(Date.now);
  const [slow, setSlow] = useState(false);
  const { currentData, error, fulfilledTimeStamp, refetch } = api.useTransactionQuery(purchase, {
    pollingInterval: slow ? 10_000 : 3_000,
    refetchOnMountOrArgChange: true,
  });
  // Una respuesta guardada de antes de abrir la pantalla no cuenta.
  const fresh = (fulfilledTimeStamp ?? 0) >= openedAt ? currentData : undefined;
  const final = fresh && fresh.status !== 'PENDING';
  const unsent = fresh?.status === 'PENDING' && !fresh.payment_submitted;
  const approved = fresh?.status === 'APPROVED';
  const gone = problemCode(error) === 'NOT_FOUND';

  const { data: delivery } = api.useDeliveryQuery(
    { ...purchase, deliveryId: fresh?.delivery_id ?? '' },
    { skip: !approved },
  );
  const { data: products } = api.useProductsQuery();
  const product = products?.find((item) => item.id === productId);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 30_000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (gone) dispatch(closed());
    else if (final) {
      dispatch(finished({ approved: Boolean(approved) }));
      dispatch(api.util.invalidateTags(['Products']));
    }
  }, [dispatch, gone, final, approved]);
  useEffect(() => {
    if (unsent) void dispatch(confirmUnsent(purchase));
    // Basta una comprobación por pantalla y compra.
  }, [dispatch, unsent, purchase.id, purchase.token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!fresh || unsent) {
    return (
      <Screen
        icon="…"
        tone="bg-tolima"
        title="Confirmando el pago"
        text={
          error
            ? 'No logramos consultar. Seguimos intentando; no vuelvas a pagar.'
            : 'Un momento, estamos consultando tu compra.'
        }
        action={<Button onClick={refetch}>Consultar de nuevo</Button>}
      />
    );
  }

  const rows: [string, ReactNode][] = [['Transacción', fresh.number]];
  const back = <Button onClick={() => dispatch(closed())}>Volver a la tienda</Button>;

  if (fresh.status === 'PENDING') {
    return (
      <Screen
        icon="◷"
        tone="bg-tolima"
        title="Confirmando el pago"
        text="Seguimos consultando. No vuelvas a pagar: puedes cerrar y regresar."
        rows={[...rows, ['Total', money(fresh.amounts.total_in_cents)]]}
        action={<Button onClick={refetch}>Consultar de nuevo</Button>}
      />
    );
  }
  if (approved) {
    rows.push(['Total cobrado', money(fresh.amounts.total_in_cents)]);
    if (delivery) rows.push(['Entrega', `${delivery.city}, ${delivery.region}`]);
    if (product) {
      rows.push([`Quedan en ${originOf(product).name}`, `${product.available_units} bolsas`]);
    }
    return (
      <Screen
        icon="✓"
        tone="bg-sierra"
        title="Pago aprobado"
        text="Tu café ya está asignado y sale hacia tu dirección."
        rows={rows}
        action={back}
      />
    );
  }
  if (card) {
    rows.push([
      'Tarjeta',
      <span key="card" className="flex items-center justify-end gap-1.5">
        <BrandLogo brand={card.brand} className="h-3.5" />
        •••• {card.last4}
      </span>,
    ]);
  }
  return (
    <Screen
      icon="×"
      tone="bg-cauca"
      title={fresh.status === 'DECLINED' ? 'Pago rechazado' : 'El pago no se completó'}
      text="No se hizo ningún cobro. Puedes intentarlo con otra tarjeta."
      rows={rows}
      action={
        <div className="space-y-2">
          <Button onClick={() => dispatch(retried())}>Probar con otra tarjeta</Button>
          <button
            type="button"
            className="min-h-10 text-sm text-soft underline-offset-4 transition hover:text-ink hover:underline"
            onClick={() => dispatch(closed())}
          >
            Volver a la tienda
          </button>
        </div>
      }
    />
  );
};

export const Result = () => {
  const busy = useAppSelector((state) => state.checkout.busy);
  const purchase = useAppSelector((state) => state.checkout.purchase);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!busy && !purchase) dispatch(closed());
  }, [busy, purchase, dispatch]);

  // Mientras se envía el cobro no se consulta: aún diría que no hay cobro.
  if (busy || !purchase) {
    return (
      <Screen icon="…" tone="bg-tolima" title="Enviando tu pago" text="No cierres esta pantalla." />
    );
  }
  return <Outcome key={purchase.id} purchase={{ id: purchase.id, token: purchase.token }} />;
};
