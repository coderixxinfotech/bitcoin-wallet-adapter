import { useCallback, useState } from "react";
import { useDispatch, useStore } from "react-redux";
import type { RootState } from "../stores";
import { setSignature } from "../stores/reducers/generalReducer";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { checkNetwork, failure, providerFor, signText, walletId } from "../utils/providers";

type MessageOptions = { address: string; message: string; wallet: string; fractal?: boolean };

export function useMessageSign() {
  const store = useStore<RootState>();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const signMessage = useCallback(async (options: MessageOptions) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { network, walletDetails } = store.getState().general;
      const id = walletId(options.wallet);
      const { address, message } = options;
      const fractal = options.fractal ?? walletDetails?.fractal;
      if (walletDetails && (walletId(walletDetails.wallet) !== id || !!walletDetails.fractal !== !!fractal)) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Check your selected wallet and network.");
      }
      const provider = providerFor(id, network, fractal);
      const check = () => {
        const current = store.getState().general;
        if (current.network !== network || current.walletDetails !== walletDetails || providerFor(id, network, fractal) !== provider) {
          throw new BWAError(Code.USER_CANCELLED, "Wallet changed during signing.");
        }
      };
      await checkNetwork(provider, network, fractal);
      check();
      const signed = await signText(id, provider, address, message, network);
      check();
      setResult(signed);
      dispatch(setSignature(signed));
    } catch (cause) {
      const problem = failure(cause, Code.MESSAGE_SIGNING_FAILED, "Message signing failed.");
      setError(problem);
      bwaErrorManager.emitError(problem);
    } finally { setLoading(false); }
  }, [store, dispatch]);
  return { signMessage, loading, result, error };
}
