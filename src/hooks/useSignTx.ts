import { useCallback, useState } from "react";
import { useStore } from "react-redux";
import type { BWAStore, RootState } from "../stores";
import type { CommonSignOptions, CommonSignResponse } from "../types";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { failure, WalletId, walletId } from "../utils/providers";
import { parsePsbt, signPsbt } from "../utils/psbt";

// Individual wallet hooks historically worked outside WalletProvider.
export function useLegacySign(target?: WalletId, store?: Pick<BWAStore, "getState">): CommonSignResponse {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const sign = useCallback(async (options: CommonSignOptions) => {
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const state = store?.getState().general;
      const account = state?.walletDetails;
      const network = state?.network ?? options.network;
      if (!target && !account?.connected) throw new BWAError(Code.WALLET_NOT_CONNECTED, "Connect a wallet first.");
      const id = target ?? walletId(account!.wallet);
      if (network !== options.network || (account && (walletId(account.wallet) !== id ||
          (options.fractal !== undefined && options.fractal !== !!account.fractal)))) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Check your selected wallet and network.");
      }
      if (!options.inputs?.length) throw new BWAError(Code.VALIDATION_ERROR, "Specify signing inputs.");
      const psbt = parsePsbt(options.psbt, target && target !== "xverse" ? "hex" : "base64");
      const hex = await signPsbt(id, { ...options, psbt, fractal: options.fractal ?? account?.fractal, broadcast: false }, () => {
        if (!store) return;
        const current = store.getState().general;
        if (current.network !== network || current.walletDetails !== account) throw new BWAError(Code.USER_CANCELLED, "Wallet changed.");
      });
      setResult(parsePsbt(hex, "hex").toBase64());
    } catch (cause) {
      const problem = failure(cause, Code.PSBT_SIGNING_FAILED, "PSBT signing failed.");
      setError(problem);
      bwaErrorManager.emitError(problem);
    } finally { setLoading(false); }
  }, [store, target]);
  return { sign, loading, result, error };
}

export function useSignTx() {
  const store = useStore<RootState>();
  const { sign, ...state } = useLegacySign(undefined, store);
  return { signTx: sign, ...state };
}
