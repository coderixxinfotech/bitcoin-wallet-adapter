import type { WalletDetails } from "../types";
import { Network } from "./network";
type Session = {
    details: WalletDetails;
    message: string;
    signature: string;
};
export declare function sessionMessage(address: string, network: Network, issued?: string): string;
export declare function clearSession(): void;
export declare function saveSession(session: Session): void;
export declare function readSession(): Session | null;
export declare function validSession({ details, message, signature }: Session, network: Network): boolean;
export {};
