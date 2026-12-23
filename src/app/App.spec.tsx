import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { stepChanged } from '../features/checkout/checkoutSlice';
import { App } from './App';
import { createStore } from './store';

describe('App', () => {
  it('empieza en el producto y sigue el paso guardado en el store', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );
    expect(screen.getByRole('heading', { name: 'Tienda de café' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-step', 'product');

    act(() => void store.dispatch(stepChanged('summary')));
    expect(screen.getByRole('main')).toHaveAttribute('data-step', 'summary');
  });
});
