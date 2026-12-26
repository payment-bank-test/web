import { useEffect, useState, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { api, problemCode, type Purchase } from '../../shared/api';
import { Button } from '../../shared/Button';
import { money } from '../../shared/format';
import { Spinner, Stages } from '../../shared/Waiting';
import { originOf } from '../catalog/origin';
import { BrandLogo } from './BrandLogo';
import { closed, finished, retried } from './checkoutSlice';
import { confirmUnsent } from './confirmUnsent';
import { Screen } from './Screen';

const LATE =
  'A veces el banco tarda varios minutos. Puedes cerrar y volver: no se cobra dos veces.';

const Pending = ({ label }: { label: string }) => (
  <span className="flex items-center justify-end gap-2 font-normal text-soft">
    <Spinner className="size-3.5" />
    {label}
  </span>
);

/** Solo pinta lo que la API responde después de abrir la pantalla, nunca lo guardado. */
const Outcome = ({ purchase }: { purchase: Purchase }) => {
  const dispatch = useAppDispatch();
  const { productId, card } = useAppSelector((state) => state.checkout);
  const [openedAt] = useState(Date.now);
  const [slow, setSlow] = useState(false);
  // Desde el desenlace se deja de consultar y el stock anterior ya no vale.
  const [settledAt, setSettledAt] = useState<number>();
  const { currentData, error, fulfilledTimeStamp, refetch } = api.useTransactionQuery(purchase, {
    pollingInterval: settledAt ? 0 : slow ? 10_000 : 3_000,
    refetchOnMountOrArgChange: true,
  });
  // Una respuesta guardada de antes de abrir la pantalla no cuenta.
  const fresh = (fulfilledTimeStamp ?? 0) >= openedAt ? currentData : undefined;
  const final = fresh && fresh.status !== 'PENDING';
  const unsent = fresh?.status === 'PENDING' && !fresh.payment_submitted;
  const approved = fresh?.status === 'APPROVED';
  const gone = problemCode(error) === 'NOT_FOUND';
  if (final && !settledAt) setSettledAt(fulfilledTimeStamp);

  const { data: delivery, isError: deliveryFailed } = api.useDeliveryQuery(
    { ...purchase, deliveryId: fresh?.delivery_id ?? '' },
    { skip: !approved },
  );
  const {
    data: products,
    isError: stockFailed,
    fulfilledTimeStamp: stockAt = 0,
  } = api.useProductsQuery();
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
        title="Confirmando el pago"
        text="Seguimos consultando. No vuelvas a pagar: puedes cerrar y regresar."
        late={LATE}
        progress={<Stages current={2} />}
        rows={[...rows, ['Total', money(fresh.amounts.total_in_cents)]]}
        action={<Button onClick={refetch}>Consultar de nuevo</Button>}
      />
    );
  }
  if (approved) {
    rows.push(['Total cobrado', money(fresh.amounts.total_in_cents)]);
    rows.push([
      'Entrega',
      delivery ? (
        `${delivery.city}, ${delivery.region}`
      ) : deliveryFailed ? (
        'No pudimos consultarla'
      ) : (
        <Pending key="delivery" label="Preparando la entrega…" />
      ),
    ]);
    if (product && !stockFailed) {
      rows.push([
        `Quedan en ${originOf(product).name}`,
        settledAt && stockAt > settledAt ? (
          `${product.available_units} bolsas`
        ) : (
          <Pending key="stock" label="Actualizando…" />
        ),
      ]);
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
      <Screen
        title="Enviando tu pago"
        text="No cierres esta pantalla."
        late={LATE}
        progress={<Stages current={1} />}
      />
    );
  }
  return <Outcome key={purchase.id} purchase={{ id: purchase.id, token: purchase.token }} />;
};
