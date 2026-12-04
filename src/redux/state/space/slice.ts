import { createSlice } from '@reduxjs/toolkit';

import { logoutMe } from '../auth/thunks';
import initialState from './initialState';
import { currentSpaceLost, spaceDataRefreshed, spaceSelected } from './thunks';

const spaceSlice = createSlice({
  name: 'space',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(logoutMe.fulfilled, () => initialState);

    builder.addCase(spaceSelected, (state, action) => {
      state.currentSpaceId = action.payload.spaceId;
      state.selectedAt = action.payload.selectedAt;
      state.refreshedAt = action.payload.selectedAt;
      state.lostSpace = null;
    });

    builder.addCase(currentSpaceLost, (state, action) => {
      state.currentSpaceId = null;
      state.selectedAt = action.payload.lostAt;
      state.refreshedAt = action.payload.lostAt;
      state.lostSpace = action.payload.space;
    });

    builder.addCase(spaceDataRefreshed, (state, action) => {
      state.refreshedAt = action.payload;
    });
  },
});

export default spaceSlice.reducer;
