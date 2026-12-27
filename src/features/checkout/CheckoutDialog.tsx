import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { CardForm } from './CardForm';
import { stepChanged } from './checkoutSlice';
import { DeliveryForm } from './DeliveryForm';

/** Modal de tarjeta y entrega: a pantalla completa en el móvil, centrado en escritorio. */
export const CheckoutDialog = () => {
  const dispatch = useAppDispatch();
  const step = useAppSelector((state) => state.checkout.step);
  const open = step === 'card' || step === 'delivery';
  // Mientras sale, el panel sigue mostrando lo que tenía.
  const [shown, setShown] = useState(step);
  if (open && shown !== step) setShown(step);

  return (
    <Dialog.Root open={open} onOpenChange={() => dispatch(stepChanged('product'))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-ink/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Al pasar al resumen ese botón ya no está.
            const opener = document.getElementById('pagar');
            if (!opener) return;
            event.preventDefault();
            opener.focus();
          }}
          onEscapeKeyDown={(event) => {
            if ((event.target as Element).getAttribute('aria-expanded') === 'true') {
              event.preventDefault();
            }
          }}
          className="fixed inset-0 flex flex-col bg-bone lg:inset-auto lg:top-1/2 lg:left-1/2 lg:h-[min(44rem,90dvh)] lg:w-[30rem] lg:-translate-1/2 lg:overflow-hidden lg:rounded-4xl max-lg:data-[state=closed]:animate-sheet-out max-lg:data-[state=open]:animate-sheet-in lg:data-[state=closed]:animate-pop-out lg:data-[state=open]:animate-pop-in"
        >
          <div className="flex h-16 shrink-0 items-center justify-between px-5">
            <Dialog.Title className="font-display text-2xl">
              {shown === 'card' ? 'Tu tarjeta' : '¿A dónde va?'}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Cerrar"
              className="size-11 rounded-full bg-surface text-2xl leading-none transition hover:rotate-90 hover:bg-line"
            >
              ×
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col rounded-t-4xl bg-card pt-4 shadow-lg shadow-ink/10">
            {shown === 'card' ? <CardForm /> : <DeliveryForm />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
