import { BWAError } from "../utils/errorHandler";
import { Network } from "../utils/network";
export type PaymentOptions = {
    network?: Network;
    address: string;
    /** Whole satoshis. */
    amount: number;
    fractal?: boolean;
};
export declare const usePayBTC: () => {
    payBTC: (options: PaymentOptions) => Promise<string>;
    loading: boolean;
    result: string | null;
    error: BWAError | null;
};
