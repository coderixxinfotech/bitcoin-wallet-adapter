import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { setLastWallet, setSignature, setWalletDetails } from "../stores/reducers/generalReducer";
import type { RootState } from "../stores";
import type { WalletDetails, IAvailableWallet } from "../types";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { checkNetwork, discover, failure, providerFor, requestDetails, signText, walletId } from "../utils/providers";
import { clearSession, readSession, saveSession, sessionMessage, validSession } from "../utils/session";
import useDisconnect, { pendingConnections } from "./useDisconnect";
export interface UseWalletConnectReturn {
  // Connection State
  isConnected: boolean;
  isLoading: boolean;
  error: Error | null;
  signature: string | null;
  
  // Wallet Information
  currentWallet: WalletDetails | null;
  lastWallet: string;
  availableWallets: IAvailableWallet[];
  meWallets: readonly any[];
  
  // Actions
  connect: (walletType: string, options?: any) => Promise<void>;
  disconnect: () => void;
  
  // Utilities
  checkAvailableWallets: () => IAvailableWallet[];
  refreshBalance: () => Promise<void>;
}

export const useWalletConnect = (): UseWalletConnectReturn => {
  const store = useStore<RootState>();
  const dispatch = useDispatch();
  const { network, walletDetails, lastWallet, signature } = useSelector((s: RootState) => s.general);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [availableWallets, setAvailable] = useState<IAvailableWallet[]>([]);
  const checkAvailableWallets = useCallback(() => discover(network), [network]);
  const reset = useDisconnect();
  const disconnect = useCallback(() => {
    reset();
    setError(null);
    setLoading(false);
  }, [reset]);

  useEffect(() => {
    const refresh = () => setAvailable(checkAvailableWallets());
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [checkAvailableWallets]);

  const connect = useCallback(async (name: string, options?: { fractal?: boolean }) => {
    if (pendingConnections.has(store)) throw new BWAError(Code.WALLET_CONNECTION_FAILED, "Already connecting.");
    const attempt = {};
    pendingConnections.set(store, attempt);
    setLoading(true);
    setError(null);
    try {
      const id = walletId(name);
      const fractal = !!options?.fractal;
      const provider = providerFor(id, network, fractal);
      const check = () => {
        if (pendingConnections.get(store) !== attempt || store.getState().general.network !== network ||
            providerFor(id, network, fractal) !== provider) {
          throw new BWAError(Code.USER_CANCELLED, "Connection changed. Please reconnect.");
        }
      };
      check();
      const details = await requestDetails(id, provider, network, fractal);
      check();
      const message = sessionMessage(details.ordinal, network);
      const signed = await signText(id, provider, details.ordinal, message, network);
      check();
      await checkNetwork(provider, network, fractal);
      check();
      saveSession({ details, message, signature: signed });
      dispatch(setWalletDetails(details));
      dispatch(setLastWallet(id));
      dispatch(setSignature(signed));
    } catch (reason) {
      const problem = failure(reason, Code.WALLET_CONNECTION_FAILED, "Connection failed. Unlock the wallet and retry.");
      if (pendingConnections.get(store) === attempt) {
        setError(problem);
        bwaErrorManager.emitError(problem);
      }
      throw problem;
    } finally {
      if (pendingConnections.get(store) === attempt) pendingConnections.delete(store);
      setLoading(false);
    }
  }, [store, network, dispatch]);

  useEffect(() => {
    if (walletDetails || pendingConnections.has(store)) return;
    const session = readSession();
    if (!session) return;
    if (!validSession(session, network)) {
      clearSession();
      return;
    }
    saveSession(session);
    dispatch(setWalletDetails(session.details));
    dispatch(setLastWallet(walletId(session.details.wallet)));
  }, [walletDetails, network, dispatch, store]);

  // Retained for consumers using the old connection-only hook.
  const refreshBalance = useCallback(async () => {}, []);
  return { isConnected: !!walletDetails?.connected, isLoading, error, signature: signature || null,
    currentWallet: walletDetails, lastWallet, availableWallets, meWallets: [], connect,
    disconnect, checkAvailableWallets, refreshBalance };
};
