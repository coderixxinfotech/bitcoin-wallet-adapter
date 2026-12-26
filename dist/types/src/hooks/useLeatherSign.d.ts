import type { CommonSignResponse } from "../types";
/** @deprecated Leather is no longer supported. Use useSignTx with an active provider. */
export declare function useLeatherSign(_options?: {
    hex?: string;
    signAtIndex?: number[];
    allowedSighash?: number[];
}): CommonSignResponse;
