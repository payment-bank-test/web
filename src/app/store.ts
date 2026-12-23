import { configureStore } from '@reduxjs/toolkit';
import { useSelector } from 'react-redux';
import { checkoutReducer } from '../features/checkout/checkoutSlice';

export const createStore = () => configureStore({ reducer: { checkout: checkoutReducer } });

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export const useAppSelector = useSelector.withTypes<RootState>();
