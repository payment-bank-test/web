import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Los cinco pasos del flujo de compra; el último regresa al producto. */
export type Step = 'product' | 'details' | 'summary' | 'result';

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: { step: 'product' as Step },
  reducers: {
    stepChanged: (state, action: PayloadAction<Step>) => {
      state.step = action.payload;
    },
  },
});

export const { stepChanged } = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;
