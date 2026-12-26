import { useCallback, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Verifier } from "bip322-js";
import type { RootState } from "../stores";
import type { CommonSignOptions } from "../types";
import { setSignature } from "../stores/reducers/generalReducer";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { checkNetwork, failure, providerFor, signText, walletId } from "../utils/providers";
import { parsePsbt, signPsbt } from "../utils/psbt";

export interface SignMessageOptions {
  network: "testnet" | "mainnet";
  address: string;
  message: string;
  wallet: string;
  fractal?: boolean;
}

export interface SignTransactionOptions {
  network: "testnet" | "mainnet";
  address: string;
  recipient: string;
  amount: number;
  feeRate?: number;
  wallet: string;
  fractal?: boolean;
}

export interface UseWalletSigningReturn {
  // Signing State
  isLoading: boolean;
  error: Error | null;
  lastSignature: string | null;

  // Message Signing
  signMessage: (options: SignMessageOptions) => Promise<string>;
  verifyMessage: (message: string, signature: string, address: string) => Promise<boolean>;

  // Transaction Signing
  signTransaction: (options: SignTransactionOptions) => Promise<string>;

  // PSBT Signing
  signPSBT: (psbtHex: string, options?: { broadcast?: boolean; inputs?: CommonSignOptions["inputs"] }) => Promise<string>;

  // Utilities
  clearSignature: () => void;
}

export function useWalletSigning(): UseWalletSigningReturn {
  const store = useStore<RootState>();
  const dispatch = useDispatch();
  const lastSignature = useSelector((state: RootState) => state.general.signature || null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = useCallback(async (code: Code, operation: () => Promise<string>) => {
    setLoading(true);
    setError(null);
    try {
      return await operation();
    } catch (cause) {
      const problem = failure(cause, code, "Wallet request failed.");
      setError(problem);
      bwaErrorManager.emitError(problem);
      throw problem;
    } finally { setLoading(false); }
  }, []);
  const context = useCallback(() => {
    const { walletDetails: account, network } = store.getState().general;
    if (!account?.connected) throw new BWAError(Code.WALLET_NOT_CONNECTED, "Connect a wallet first.");
    const check = () => {
      const current = store.getState().general;
      if (current.network !== network || current.walletDetails !== account) throw new BWAError(Code.USER_CANCELLED, "Wallet changed.");
    };
    return { id: walletId(account.wallet), network, fractal: account.fractal, check };
  }, [store]);
  const signMessage = useCallback((options: SignMessageOptions) => run(Code.MESSAGE_SIGNING_FAILED, async () => {
    const { id, network, fractal, check } = context();
    const { address, message } = options;
    if (id !== walletId(options.wallet) || network !== options.network ||
        (options.fractal !== undefined && options.fractal !== !!fractal)) {
      throw new BWAError(Code.NETWORK_MISMATCH, "Check your selected wallet and network.");
    }
    const provider = providerFor(id, network, fractal);
    await checkNetwork(provider, network, fractal);
    check();
    const signature = await signText(id, provider, address, message, network);
    check();
    dispatch(setSignature(signature));
    return signature;
  }), [context, dispatch, run]);
  const signPSBT: UseWalletSigningReturn["signPSBT"] = useCallback((hex, options) => run(Code.PSBT_SIGNING_FAILED, async () => {
    const { id, network, fractal, check } = context();
    return signPsbt(id, { network, fractal, psbt: parsePsbt(hex, "hex"), action: "other",
      inputs: options?.inputs, broadcast: options?.broadcast === true }, check);
  }), [context, run]);
  const verifyMessage = useCallback(async (message: string, signature: string, address: string) => {
    try { return Verifier.verifySignature(address, message, signature); } catch { return false; }
  }, []);
  const clearSignature = useCallback(() => { dispatch(setSignature("")); setError(null); }, [dispatch]);
  const signTransaction = useCallback(() => run(Code.UNSUPPORTED_OPERATION, async () => {
    throw new BWAError(Code.UNSUPPORTED_OPERATION, "Use signPSBT for signing or payBTC for a payment.");
  }), [run]);
  return { lastSignature, isLoading, error, signMessage, signPSBT, verifyMessage, clearSignature, signTransaction };
}
