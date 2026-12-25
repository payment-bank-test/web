import { ProductPage } from '../features/catalog/ProductPage';
import { CheckoutDialog } from '../features/checkout/CheckoutDialog';
import { Result } from '../features/checkout/Result';
import { Summary } from '../features/checkout/Summary';
import { useAppSelector } from './store';

export const App = () => {
  const step = useAppSelector((state) => state.checkout.step);

  if (step === 'summary') return <Summary />;
  if (step === 'result') return <Result />;
  return (
    <>
      <ProductPage />
      <CheckoutDialog />
    </>
  );
};
