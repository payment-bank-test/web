import * as Dialog from '@radix-ui/react-dialog';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { CardForm } from './CardForm';
import { stepChanged } from './checkoutSlice';
import { DeliveryForm } from './DeliveryForm';

/** Modal de tarjeta y entrega: a pantalla completa en el móvil, centrado en escritorio. */
export const CheckoutDialog = () => {
  const dispatch = useAppDispatch();
  const step = useAppSelector((state) => state.checkout.step);
  const open = step === 'card' || step === 'delivery';

  return (
    <Dialog.Root open={open} onOpenChange={() => dispatch(stepChanged('product'))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 flex flex-col bg-bone lg:inset-auto lg:top-1/2 lg:left-1/2 lg:h-[min(44rem,90dvh)] lg:w-[30rem] lg:-translate-1/2 lg:overflow-hidden lg:rounded-4xl"
        >
          <div className="flex h-16 shrink-0 items-center justify-between px-5">
            <Dialog.Title className="font-display text-2xl">
              {step === 'card' ? 'Tu tarjeta' : '¿A dónde va?'}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Cerrar"
              className="size-11 rounded-full bg-surface text-2xl leading-none"
            >
              ×
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col rounded-t-4xl bg-card pt-4 shadow-lg shadow-ink/10">
            {step === 'card' ? <CardForm /> : <DeliveryForm />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
