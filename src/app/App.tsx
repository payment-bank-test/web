import { useAppSelector } from './store';

export function App() {
  const step = useAppSelector((state) => state.checkout.step);
  return (
    <main data-step={step}>
      <h1>Tienda de café</h1>
    </main>
  );
}
