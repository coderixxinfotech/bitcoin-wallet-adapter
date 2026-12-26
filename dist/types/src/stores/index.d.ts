export declare const bwaStore: import("@reduxjs/toolkit").EnhancedStore<{
    notifications: import("./reducers/notificationReducers").NotificationsState;
    general: import("./reducers/generalReducer").GeneralState;
    bitcoinPrice: import("./reducers/bitcoinPriceReducer").BitcoinPriceState;
}, import("redux").UnknownAction, import("@reduxjs/toolkit").Tuple<[import("redux").StoreEnhancer<{
    dispatch: import("redux-thunk").ThunkDispatch<{
        notifications: import("./reducers/notificationReducers").NotificationsState;
        general: import("./reducers/generalReducer").GeneralState;
        bitcoinPrice: import("./reducers/bitcoinPriceReducer").BitcoinPriceState;
    }, undefined, import("redux").UnknownAction>;
}>, import("redux").StoreEnhancer]>>;
export type RootState = ReturnType<typeof bwaStore.getState>;
export type AppDispatch = typeof bwaStore.dispatch;
export interface BWAStore {
    getState(): RootState;
    dispatch: AppDispatch;
}
