import { BWAError } from "../utils/errorHandler";
import { InscriptionTransfer, RuneTransfer } from "./usePayBTC";
export interface Inscription {
    inscriptionId: string;
    [field: string]: unknown;
}
export interface RuneBalance {
    runeName: string;
    amount: string;
    divisibility: number;
    symbol?: string;
}
export declare function useOrdinals(): {
    loading: boolean;
    result: string | null;
    error: BWAError | null;
    getInscriptions: (offset?: number, limit?: number) => Promise<{
        total: number;
        list: Inscription[];
    }>;
    sendInscription: (data: InscriptionTransfer) => Promise<string>;
};
export declare function useRunes(): {
    loading: boolean;
    result: string | null;
    error: BWAError | null;
    getRuneBalances: () => Promise<RuneBalance[]>;
    sendRune: (data: RuneTransfer) => Promise<string>;
};
