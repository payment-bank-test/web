import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { api } from '../../shared/api';
import { Button } from '../../shared/Button';
import { money } from '../../shared/format';
import { Spinner, Stages } from '../../shared/Waiting';
import { Bag } from '../catalog/Bag';
import { originOf } from '../catalog/origin';
import { Lines } from '../catalog/ProductPage';
import { BrandLogo } from './BrandLogo';
import { stepChanged } from './checkoutSlice';
import { acceptance } from './gateway';
import { pay } from './pay';
import { Screen } from './Screen';

type Links = { acceptanceLink: string; personalDataLink: string };

const NOTICES = {
  'price-changed': 'El total cambió. Revísalo antes de pagar; no se ha cobrado nada.',
  offline: 'No pudimos conectar. No se ha cobrado nada; inténtalo de nuevo.',
};

const Terms = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-huila underline">
    {children}
  </a>
);

/** Resumen como _backdrop_: el producto queda atrás y la hoja del pedido sube al frente. */
export const Summary = () => {
  const dispatch = useAppDispatch();
  const state = useAppSelector((root) => root.checkout);
  const { data: products, isError, refetch } = api.useProductsQuery();
  const [links, setLinks] = useState<Links>();
  const [accepted, setAccepted] = useState({ terms: false, data: false });
  const [attempt, setAttempt] = useState(0);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    let current = true;
    acceptance()
      .then((documents) => current && setLinks(documents))
      .catch(() => current && setUnreachable(true));
    return () => {
      current = false;
    };
  }, [attempt]);

  const product = products?.find((item) => item.id === state.productId);
  const amounts = state.purchase?.amounts ?? product?.checkout;
  if (!products && isError) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert">No pudimos cargar tu pedido. No se ha cobrado nada.</p>
        <Button className="max-w-xs" onClick={refetch}>
          Reintentar
        </Button>
      </main>
    );
  }
  if (!product || !amounts || !state.card) {
    return (
      <main className="h-dvh animate-pulse bg-surface" aria-busy="true" aria-label="Cargando" />
    );
  }
  const origin = originOf(product);
  if (state.busy) {
    return (
      <Screen
        title="Enviando tu pago"
        text="No cierres esta pantalla."
        late="La conexión está lenta. Seguimos intentando."
        progress={<Stages current={state.purchase ? 1 : 0} />}
      />
    );
  }
  const notice = state.notice === 'price-changed' || state.notice === 'offline' ? state.notice : '';

  return (
    <main className="mx-auto flex h-dvh max-w-[30rem] flex-col overflow-hidden bg-surface">
      <header className="flex shrink-0 justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          {!state.paymentKey && (
            <button
              type="button"
              className="mb-2 min-h-8 text-sm text-soft transition hover:-translate-x-0.5 hover:text-ink"
              onClick={() => dispatch(stepChanged('delivery'))}
            >
              ← Editar datos
            </button>
          )}
          <h1 className="font-display text-4xl">{origin.name}</h1>
          <p className="text-xs text-soft">
            340 g ·{' '}
            {origin.notes
              .slice(0, -1)
              .map((note, index) => (index ? note.toLowerCase() : note))
              .join(' y ')}
          </p>
        </div>
        <div className="flex size-24 items-center justify-center self-center rounded-3xl bg-card">
          <Bag origin={origin.name} color={origin.color} small />
        </div>
      </header>

      <section
        aria-labelledby="order"
        className="flex min-h-0 flex-1 animate-rise flex-col rounded-t-4xl bg-card shadow-2xl shadow-ink/15"
      >
        <div className="flex-1 overflow-y-auto px-5 pt-5">
          <h2 id="order" className="mb-3 font-display text-2xl">
            Tu pedido
          </h2>
          <Lines product={product.name} amounts={amounts} />
          <div className="my-3 rounded-2xl bg-bone px-4 py-2 text-xs">
            <p className="flex items-center gap-1.5 font-bold">
              <BrandLogo brand={state.card.brand} className="h-3.5" />
              •••• {state.card.last4} · {state.card.installments}{' '}
              {state.card.installments === 1 ? 'cuota' : 'cuotas'}
            </p>
            {state.buyer && (
              <p className="truncate text-soft">
                {state.buyer.addressLine}, {state.buyer.city}
              </p>
            )}
          </div>
          {links && (
            <div className="space-y-1 text-[13px]">
              <label className="flex min-h-10 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-huila"
                  checked={accepted.terms}
                  onChange={(e) => setAccepted({ ...accepted, terms: e.target.checked })}
                />
                <span>
                  Acepto los <Terms href={links.acceptanceLink}>términos y la privacidad</Terms>
                </span>
              </label>
              <label className="flex min-h-10 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-huila"
                  checked={accepted.data}
                  onChange={(e) => setAccepted({ ...accepted, data: e.target.checked })}
                />
                <span>
                  Autorizo el <Terms href={links.personalDataLink}>tratamiento de mis datos</Terms>
                </span>
              </label>
            </div>
          )}
          {!links && !unreachable && (
            <p className="flex min-h-20 items-center gap-2 text-sm text-soft">
              <Spinner /> Cargando los documentos de la pasarela…
            </p>
          )}
          {unreachable && (
            <p role="alert" className="text-sm text-huila">
              No pudimos cargar los documentos de la pasarela.{' '}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setUnreachable(false);
                  setAttempt(attempt + 1);
                }}
              >
                Reintentar
              </button>
            </p>
          )}
          {notice && (
            <p role="alert" className="mt-2 text-sm text-huila">
              {NOTICES[notice]}
            </p>
          )}
        </div>
        <div className="px-5 py-3">
          <Button
            disabled={!links || !accepted.terms || !accepted.data}
            onClick={() => dispatch(pay(amounts.total_in_cents))}
          >
            Pagar {money(amounts.total_in_cents)}
          </Button>
        </div>
      </section>
    </main>
  );
};
