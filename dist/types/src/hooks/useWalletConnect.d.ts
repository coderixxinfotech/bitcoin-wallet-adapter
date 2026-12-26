import type { WalletDetails, IAvailableWallet } from "../types";
export interface UseWalletConnectReturn {
    isConnected: boolean;
    isLoading: boolean;
    error: Error | null;
    signature: string | null;
    currentWallet: WalletDetails | null;
    lastWallet: string;
    availableWallets: IAvailableWallet[];
    meWallets: readonly any[];
    connect: (walletType: string, options?: any) => Promise<void>;
    disconnect: () => void;
    checkAvailableWallets: () => IAvailableWallet[];
    refreshBalance: () => Promise<void>;
}
export declare const useWalletConnect: () => UseWalletConnectReturn;
