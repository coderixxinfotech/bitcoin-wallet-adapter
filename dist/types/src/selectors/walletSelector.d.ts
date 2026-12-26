import { RootState } from "../stores";
export declare const walletAddressSelector: ((state: {
    notifications: import("../stores/reducers/notificationReducers").NotificationsState;
    general: import("../stores/reducers/generalReducer").GeneralState;
    bitcoinPrice: import("../stores/reducers/bitcoinPriceReducer").BitcoinPriceState;
}) => {
    ordinal_address: string;
    cardinal_address: string;
    ordinal_pubkey: string;
    cardinal_pubkey: string;
    wallet: string | null;
    connected: boolean;
} | null) & {
    clearCache: () => void;
    resultsCount: () => number;
    resetResultsCount: () => void;
} & {
    resultFunc: (resultFuncArgs_0: import("..").WalletDetails | null) => {
        ordinal_address: string;
        cardinal_address: string;
        ordinal_pubkey: string;
        cardinal_pubkey: string;
        wallet: string | null;
        connected: boolean;
    } | null;
    memoizedResultFunc: ((resultFuncArgs_0: import("..").WalletDetails | null) => {
        ordinal_address: string;
        cardinal_address: string;
        ordinal_pubkey: string;
        cardinal_pubkey: string;
        wallet: string | null;
        connected: boolean;
    } | null) & {
        clearCache: () => void;
        resultsCount: () => number;
        resetResultsCount: () => void;
    };
    lastResult: () => {
        ordinal_address: string;
        cardinal_address: string;
        ordinal_pubkey: string;
        cardinal_pubkey: string;
        wallet: string | null;
        connected: boolean;
    } | null;
    dependencies: [(state: RootState) => import("..").WalletDetails | null];
    recomputations: () => number;
    resetRecomputations: () => void;
    dependencyRecomputations: () => number;
    resetDependencyRecomputations: () => void;
} & {
    argsMemoize: typeof import("reselect").weakMapMemoize;
    memoize: typeof import("reselect").weakMapMemoize;
};
