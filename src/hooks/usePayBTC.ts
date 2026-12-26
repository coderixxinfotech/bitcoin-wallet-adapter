import { useCallback, useState } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../stores";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { Network, validAddress } from "../utils/network";
import { capabilities, checkNetwork, failure, providerFor, walletId, xverse } from "../utils/providers";

export type PaymentOptions = { network?: Network; address: string; amount: number; fractal?: boolean };
export type InscriptionTransfer = { address: string; inscriptionId: string };
export type RuneTransfer = { address: string; amount: string } & (
  { runeId: string; runeName?: never } | { runeName: string; runeId?: never }
);
type Transfer = { kind: "sendBitcoin"; data: PaymentOptions } |
  { kind: "sendInscription"; data: InscriptionTransfer } |
  { kind: "sendRune"; data: RuneTransfer };

const pending = new WeakSet<object>();
const uncertain = "Payment outcome unknown. Check wallet history before retrying.";

function validate(request: Transfer, network: Network, id: string) {
  if (!validAddress(request.data.address, network)) {
    throw new BWAError(Code.VALIDATION_ERROR, "Check the recipient address and network.");
  }
  switch (request.kind) {
    case "sendBitcoin": {
      const { amount, network: override } = request.data;
      if (override !== undefined && override !== network) throw new BWAError(Code.NETWORK_MISMATCH, "Check payment network.");
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 2100000000000000) {
        throw new BWAError(Code.VALIDATION_ERROR, "Enter positive, whole satoshis.");
      }
      break;
    }
    case "sendInscription":
      if (!/^[a-f0-9]{64}i(0|[1-9]\d*)$/i.test(request.data.inscriptionId)) {
        throw new BWAError(Code.VALIDATION_ERROR, "Invalid inscription ID.");
      }
      break;
    case "sendRune": {
      const { amount, runeName, runeId } = request.data;
      if (typeof amount !== "string" || !/^(0|[1-9]\d*)(\.\d+)?$/.test(amount) || !/[1-9]/.test(amount)) {
        throw new BWAError(Code.VALIDATION_ERROR, "Supply an exact positive Rune amount as a decimal string.");
      }
      if (id === "xverse" ? runeId !== undefined || !runeName || !/^[A-Z]+([•.][A-Z]+)*$/.test(runeName)
                          : runeName !== undefined || !runeId || !/^\d+:\d+$/.test(runeId)) {
        throw new BWAError(Code.VALIDATION_ERROR, "Xverse needs a Rune name. UniSat needs a block:transaction Rune ID.");
      }
    }
  }
}

export function useTransfer() {
  const store = useStore<RootState>();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<BWAError | null>(null);
  const send = useCallback(async (request: Transfer): Promise<string> => {
    if (pending.has(store)) {
      const busy = bwaErrorManager.createAndEmitError(Code.PAYMENT_FAILED, "A payment is already pending.");
      if (!loading) setError(busy);
      throw busy;
    }
    pending.add(store);
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const { walletDetails: account, network } = store.getState().general;
      if (!account?.connected) throw new BWAError(Code.WALLET_NOT_CONNECTED, "Connect a wallet first.");
      const id = walletId(account.wallet);
      const fractal = !!account.fractal;
      if (!validAddress(account.cardinal, network) ||
          (request.kind === "sendBitcoin" && request.data.fractal !== undefined && request.data.fractal !== fractal)) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Reconnect on the selected chain.");
      }
      const provider = providerFor(id, network, fractal);
      if (!capabilities(id, provider).includes(request.kind) || (fractal && request.kind !== "sendBitcoin")) {
        throw new BWAError(Code.UNSUPPORTED_OPERATION, "This wallet does not support the requested transfer.");
      }
      validate(request, network, id);
      await checkNetwork(provider, network, fractal);
      const current = store.getState().general;
      if (current.network !== network || current.walletDetails !== account || providerFor(id, network, fractal) !== provider) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Wallet or network changed. Reconnect first.");
      }
      const { address } = request.data;
      let response;
      switch (request.kind) {
        case "sendBitcoin": {
          const { amount } = request.data;
          response = id === "xverse" ? await xverse(provider, "sendTransfer", { recipients: [{ address, amount }] })
            : await provider.sendBitcoin(address, amount);
          break;
        }
        case "sendInscription": {
          const { inscriptionId } = request.data;
          response = id === "xverse" ? await xverse(provider, "ord_sendInscriptions", { transfers: [{ address, inscriptionId }] })
            : await provider.sendInscription(address, inscriptionId);
          break;
        }
        case "sendRune": {
          const { amount, runeName, runeId } = request.data;
          response = id === "xverse" ? await xverse(provider, "runes_transfer", { recipients: [{ address, runeName, amount }] })
            : await provider.sendRunes(address, runeId, amount);
          break;
        }
      }
      const txid = response?.txid ?? response;
      if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid)) throw new BWAError(Code.PAYMENT_FAILED, uncertain);
      setError(null);
      setResult(txid);
      return txid;
    } catch (reason) {
      const problem = failure(reason, Code.PAYMENT_FAILED, uncertain);
      setError(problem);
      bwaErrorManager.emitError(problem);
      throw problem;
    } finally {
      pending.delete(store);
      setLoading(false);
    }
  }, [store, loading]);
  return { send, loading, result, error };
}

export function usePayBTC() {
  const { send, ...state } = useTransfer();
  const payBTC = useCallback((data: PaymentOptions) => send({ kind: "sendBitcoin", data: { ...data } }), [send]);
  return { payBTC, ...state };
}
