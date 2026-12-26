import { act, render, screen } from '@testing-library/react';
import { LateNote } from './Waiting';

afterEach(() => jest.useRealTimers());

it('pasados 10 segundos explica por qué tarda', () => {
  jest.useFakeTimers();
  render(<LateNote>El banco puede tardar.</LateNote>);
  expect(screen.queryByText('El banco puede tardar.')).not.toBeInTheDocument();

  act(() => jest.advanceTimersByTime(10_000));

  expect(screen.getByText('El banco puede tardar.')).toBeInTheDocument();
});
