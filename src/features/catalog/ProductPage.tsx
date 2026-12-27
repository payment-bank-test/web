import type { CSSProperties } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { api, type Amounts, type Product } from '../../shared/api';
import { Button } from '../../shared/Button';
import { money } from '../../shared/format';
import { Mark } from '../../shared/Logo';
import { productChosen, stepChanged } from '../checkout/checkoutSlice';
import { Bag, Picture } from './Bag';
import { originOf } from './origin';

const Header = ({ shipping }: { shipping?: number }) => (
  <header className="flex h-13 shrink-0 items-center justify-between px-5 lg:h-24 lg:px-14">
    <p className="flex items-center gap-2 font-display text-2xl lg:text-4xl">
      <Mark className="size-5 lg:size-8" /> Ramal
    </p>
    <p className="text-[13px] text-soft lg:text-sm">
      Café de origen
      {shipping !== undefined && (
        <span className="hidden lg:inline"> colombiano · Envío {money(shipping)}</span>
      )}
    </p>
  </header>
);

export const Lines = ({ product, amounts }: { product: string; amounts: Amounts }) => (
  <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
    <dt className="text-soft">{product}</dt>
    <dd className="text-right font-semibold">{money(amounts.product_in_cents)}</dd>
    <dt className="text-soft">
      Tarifa base <span className="text-xs">· cargo fijo por compra</span>
    </dt>
    <dd className="text-right font-semibold">{money(amounts.base_fee_in_cents)}</dd>
    <dt className="text-soft">Envío</dt>
    <dd className="text-right font-semibold">{money(amounts.delivery_fee_in_cents)}</dd>
    <dt className="mt-2 border-t border-line pt-3 font-bold">Total</dt>
    <dd className="mt-2 border-t border-line pt-2 text-right font-display text-2xl">
      {money(amounts.total_in_cents)}
    </dd>
  </dl>
);

const Skeleton = () => (
  <main className="flex h-dvh flex-col gap-4 p-4" aria-busy="true" aria-label="Cargando el café">
    <div className="h-9 w-32 animate-pulse rounded-full bg-surface" />
    <div className="flex-1 animate-pulse rounded-4xl bg-surface" />
    <div className="h-20 animate-pulse rounded-3xl bg-surface" />
    <div className="h-13 animate-pulse rounded-full bg-surface" />
  </main>
);

export const ProductPage = () => {
  const dispatch = useAppDispatch();
  const { data: products, isError, isFetching, refetch } = api.useProductsQuery();
  const { productId, notice } = useAppSelector((state) => state.checkout);

  if (!products) {
    if (!isError || isFetching) return <Skeleton />;
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
        <p role="alert">No pudimos cargar el café. Revisa tu conexión.</p>
        <Button className="max-w-xs" onClick={refetch}>
          Reintentar
        </Button>
      </main>
    );
  }

  // Sin elección, abre en un café que se pueda comprar.
  const product =
    products.find((item) => item.id === productId) ??
    products.find((item) => item.available_units > 0) ??
    products[0];
  if (!product) return <p className="p-8 text-center">Todavía no hay café a la venta.</p>;
  const origin = originOf(product);
  const soldOut = product.available_units === 0;

  const buy = () => {
    dispatch(productChosen(product.id));
    dispatch(stepChanged('card'));
  };

  return (
    <main
      className="mx-auto flex min-h-dvh max-w-[90rem] flex-col lg:min-h-0"
      style={{ '--accent': origin.color } as CSSProperties}
    >
      <Header shipping={product.checkout.delivery_fee_in_cents} />
      {notice === 'sold-out' && (
        <p role="alert" className="mx-4 mb-2 rounded-2xl bg-surface px-4 py-3 text-sm">
          Esa bolsa se agotó mientras comprabas. No se hizo ningún cobro.
        </p>
      )}
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[1fr_26rem] lg:gap-6 lg:px-14">
        <div className="relative mx-4 flex min-h-64 flex-1 items-center justify-center overflow-hidden rounded-4xl bg-linear-to-b from-[#f1e4d2] to-[#e6d4bf] shadow-lg shadow-ink/5 lg:mx-0 lg:min-h-[39rem]">
          <div className="absolute size-[75%] rounded-full bg-white/40 blur-2xl" />
          <span className="absolute top-3.5 left-3.5 flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-bold">
            <span className={`size-2 rounded-full ${soldOut ? 'bg-soft' : 'bg-sierra'}`} />
            {soldOut ? 'Agotado' : `Quedan ${product.available_units}`}
          </span>
          <div className="relative w-[70%] max-w-60 lg:max-w-96">
            <Bag origin={origin.name} color={origin.color} />
            <Picture
              name={origin.slug}
              width={200}
              height={200}
              eager
              className="absolute -right-[18%] -bottom-[10%] w-[78%] lg:-right-[35%]"
            />
          </div>
        </div>

        <section className="flex flex-col lg:rounded-4xl lg:bg-card lg:p-12 lg:shadow-xl lg:shadow-ink/5">
          <div className="flex items-center justify-between px-5 pt-3 lg:block lg:px-0">
            <h1 className="font-display text-4xl lg:text-7xl">{origin.name}</h1>
            <p className="text-lg font-bold lg:hidden">{money(product.price_in_cents)}</p>
          </div>
          <p className="px-5 text-xs text-soft lg:hidden">
            Total con tarifa y envío: {money(product.checkout.total_in_cents)}
          </p>
          <ul className="flex flex-wrap gap-1.5 px-5 py-1.5 lg:px-0 lg:py-4">
            {origin.notes.map((note) => (
              <li key={note} className="rounded-full bg-surface px-3 py-1 text-xs">
                {note}
              </li>
            ))}
          </ul>
          <div className="hidden lg:block">
            <Lines product={product.name} amounts={product.checkout} />
          </div>
          <div className="px-5 py-2 lg:mt-auto lg:p-0">
            <Button id="pagar" onClick={buy} disabled={soldOut}>
              {soldOut ? 'Agotado' : 'Pagar con tarjeta'}
            </Button>
          </div>
        </section>
      </div>

      <nav aria-label="Orígenes" className="shrink-0 px-4 py-2 lg:px-14 lg:py-6">
        <ul className="flex justify-between gap-1.5 lg:gap-4">
          {products.map((item: Product) => {
            const other = originOf(item);
            const current = item.id === product.id;
            return (
              <li key={item.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  aria-pressed={current}
                  onClick={() => dispatch(productChosen(item.id))}
                  className={`flex w-full flex-col items-center rounded-3xl border-2 bg-card py-1 transition lg:flex-row lg:gap-4 lg:p-3 lg:text-left hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/10 ${current ? 'border-(--accent) font-bold' : 'border-transparent hover:border-line'}`}
                >
                  <span className="flex h-13 shrink-0 items-center justify-center lg:size-22 lg:rounded-2xl lg:bg-surface">
                    <Bag origin={other.name} color={other.color} small />
                  </span>
                  <span className="max-w-full truncate px-1 text-[11px] lg:font-display lg:text-lg">
                    {other.name === 'Sierra Nevada' ? (
                      <>
                        Sierra<span className="hidden lg:inline"> Nevada</span>
                      </>
                    ) : (
                      other.name
                    )}
                    <span className="hidden font-sans text-sm font-bold lg:block">
                      {money(item.price_in_cents)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
};
