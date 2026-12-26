import type { ReactNode } from 'react';
import { useAppSelector } from '../../app/store';
import { api } from '../../shared/api';
import { Cup, LateNote } from '../../shared/Waiting';
import { Bag } from '../catalog/Bag';
import { originOf } from '../catalog/origin';

/** Pantalla de estado: en espera enseña la taza; con desenlace, su icono. */
export const Screen = ({
  icon,
  tone,
  title,
  text,
  late,
  progress,
  rows,
  action,
}: {
  /** Sin icono, la pantalla está en espera. */
  icon?: string;
  tone?: string;
  title: string;
  text: string;
  late?: string;
  progress?: ReactNode;
  rows?: [string, ReactNode][];
  action?: ReactNode;
}) => {
  const productId = useAppSelector((state) => state.checkout.productId);
  const { data: products } = api.useProductsQuery();
  const product = products?.find((item) => item.id === productId);
  const origin = product && originOf(product);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col items-center px-5 py-3 text-center">
      <div className="flex h-44 items-end justify-center gap-4 pt-4">
        {origin && <Bag origin={origin.name} color={origin.color} className="h-full" />}
        {!icon && <Cup className="h-28" />}
      </div>
      <div aria-live="polite" className="contents">
        <h1 className="mt-6 flex items-center gap-2 font-display text-3xl">
          {icon && (
            <span
              className={`flex size-8 items-center justify-center rounded-full font-sans text-lg text-card ${tone}`}
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          {title}
        </h1>
        <p className="mt-2 max-w-xs text-sm text-soft">{text}</p>
        {late && <LateNote>{late}</LateNote>}
      </div>
      {progress}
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
