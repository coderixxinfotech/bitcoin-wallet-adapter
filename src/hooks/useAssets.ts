import { useCallback } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../stores";
import { BWAError, BWAErrorCode as Code } from "../utils/errorHandler";
import { capabilities, checkNetwork, providerFor, walletId, xverse } from "../utils/providers";
import { InscriptionTransfer, RuneTransfer, useTransfer } from "./usePayBTC";

export interface Inscription { inscriptionId: string; [field: string]: unknown }
export interface RuneBalance { runeName: string; amount: string; divisibility: number; symbol?: string }

function useInventory() {
  const store = useStore<RootState>();
  return useCallback(async (kind: "ordinals" | "getRuneBalances", offset = 0, limit = 20) => {
    const { walletDetails: account, network } = store.getState().general;
    if (!account?.connected) throw new BWAError(Code.WALLET_NOT_CONNECTED, "Connect a wallet first.");
    const id = walletId(account.wallet);
    const provider = providerFor(id, network, account.fractal);
    if (account.fractal || !capabilities(id, provider).includes(kind)) {
      throw new BWAError(Code.UNSUPPORTED_OPERATION, "This wallet does not expose the requested inventory.");
    }
    await checkNetwork(provider, network);
    const assertCurrent = () => {
      const current = store.getState().general;
      if (current.network !== network || current.walletDetails !== account) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Account changed. Refresh the inventory.");
      }
    };
    assertCurrent();
    const data = kind === "getRuneBalances" ? await xverse(provider, "runes_getBalance", null)
      : id === "xverse" ? await xverse(provider, "ord_getInscriptions", { offset, limit })
      : await provider.getInscriptions(offset, limit);
    assertCurrent();
    return data;
  }, [store]);
}

export function useOrdinals() {
  const read = useInventory();
  const { send, ...state } = useTransfer();
  const getInscriptions = useCallback(async (offset = 0, limit = 20): Promise<{ total: number; list: Inscription[] }> => {
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BWAError(Code.VALIDATION_ERROR, "Use a nonnegative offset and a limit from 1 to 100.");
    }
    const data = await read("ordinals", offset, limit);
    const list = data?.list ?? data?.inscriptions;
    if (!Array.isArray(list) || !Number.isSafeInteger(data.total) || data.total < 0 ||
        list.some(item => typeof item?.inscriptionId !== "string")) {
      throw new BWAError(Code.NETWORK_ERROR, "Invalid inscription inventory.");
    }
    return { total: data.total, list };
  }, [read]);
  const sendInscription = useCallback((data: InscriptionTransfer) =>
    send({ kind: "sendInscription", data: { ...data } }), [send]);
  return { getInscriptions, sendInscription, ...state };
}

export function useRunes() {
  const read = useInventory();
  const { send, ...state } = useTransfer();
  const getRuneBalances = useCallback(async (): Promise<RuneBalance[]> => {
    const data = await read("getRuneBalances");
    if (!Array.isArray(data?.balances) || data.balances.some((b: RuneBalance) =>
      typeof b?.runeName !== "string" || typeof b.amount !== "string" || !Number.isInteger(b.divisibility))) {
      throw new BWAError(Code.NETWORK_ERROR, "Invalid Rune balances.");
    }
    return data.balances;
  }, [read]);
  const sendRune = useCallback((data: RuneTransfer) => send({ kind: "sendRune", data: { ...data } }), [send]);
  return { getRuneBalances, sendRune, ...state };
}
