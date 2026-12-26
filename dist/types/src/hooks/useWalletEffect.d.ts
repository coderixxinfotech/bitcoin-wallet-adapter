import type { Network } from "../utils/network";
import type { WalletDetails } from "../types";
export default function useWalletEffect(account: WalletDetails | null, disconnect: () => void, network: Network): void;
