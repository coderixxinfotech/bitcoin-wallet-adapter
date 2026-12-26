import { Psbt } from "bitcoinjs-lib";
import type { CommonSignOptions } from "../types";
import { WalletId } from "./providers";
export declare function parsePsbt(value: string, encoding: "hex" | "base64"): Psbt;
type Request = Omit<CommonSignOptions, "inputs" | "psbt"> & {
    inputs?: CommonSignOptions["inputs"];
    psbt: Psbt;
    broadcast?: boolean;
};
export declare function signPsbt(id: WalletId, request: Request, assertCurrent: () => void): Promise<string>;
export {};
