import { BWAError } from "../utils/errorHandler";
import { Network } from "../utils/network";
export type PaymentOptions = {
    network?: Network;
    address: string;
    amount: number;
    fractal?: boolean;
};
export type InscriptionTransfer = {
    address: string;
    inscriptionId: string;
};
export type RuneTransfer = {
    address: string;
    amount: string;
} & ({
    runeId: string;
    runeName?: never;
} | {
    runeName: string;
    runeId?: never;
});
type Transfer = {
    kind: "sendBitcoin";
    data: PaymentOptions;
} | {
    kind: "sendInscription";
    data: InscriptionTransfer;
} | {
    kind: "sendRune";
    data: RuneTransfer;
};
export declare function useTransfer(): {
    send: (request: Transfer) => Promise<string>;
    loading: boolean;
    result: string | null;
    error: BWAError | null;
};
export declare function usePayBTC(): {
    loading: boolean;
    result: string | null;
    error: BWAError | null;
    payBTC: (data: PaymentOptions) => Promise<string>;
};
export {};
