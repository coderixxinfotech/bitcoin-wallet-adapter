import type { BWAStore } from "../stores";
import type { CommonSignOptions, CommonSignResponse } from "../types";
import { WalletId } from "../utils/providers";
export declare function useLegacySign(target?: WalletId, store?: Pick<BWAStore, "getState">): CommonSignResponse;
export declare function useSignTx(): {
    loading: boolean;
    result: any;
    error: Error | null;
    signTx: (options: CommonSignOptions) => Promise<void>;
};
