import { useCallback, useState } from "react";
import { useStore } from "react-redux";
import { sendBtcTransaction } from "sats-connect";
import { useWallets } from "@wallet-standard/react";
import Wallet from "sats-connect-v2";
import type { RootState } from "../stores";
import { BWAError, BWAErrorCode as Code, bwaErrorManager } from "../utils/errorHandler";
import { getOkxProvider, matchesProviderNetwork, Network, toSatsConnectNetwork, validAddress } from "../utils/network";

export type PaymentOptions = {
  network?: Network;
  address: string;
  /** Whole satoshis. */
  amount: number;
  fractal?: boolean;
};

declare const window: Window & {
  LeatherProvider?: any;
  unisat?: any;
};

// React state alone cannot lock two clicks in one tick or two mounted buttons.
const pending = new WeakSet<object>();
const uncertain = "Payment outcome unknown. Check wallet history before retrying.";

function paymentError(reason: unknown): BWAError {
  if (reason instanceof BWAError) return reason;
  const code = (reason as { code?: number })?.code;
  if (code === 4001) {
    return new BWAError(Code.USER_REJECTED, "Payment declined.");
  }
  return new BWAError(Code.PAYMENT_FAILED, uncertain);
}

export const usePayBTC = () => {
  const { wallets } = useWallets();
  const store = useStore<RootState>();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<BWAError | null>(null);

  const payBTC = useCallback(async (options: PaymentOptions): Promise<string> => {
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
      const { address, amount, fractal } = options;
      if ((options.network !== undefined && options.network !== network) ||
          (fractal && (network !== "mainnet" || account.wallet !== "Okx")) ||
          !validAddress(account.cardinal, network)) {
        throw new BWAError(Code.NETWORK_MISMATCH, "Reconnect on the selected network.");
      }
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 2100000000000000 ||
          !validAddress(address, network)) {
        throw new BWAError(Code.VALIDATION_ERROR, "Check the recipient network and whole satoshi amount.");
      }
      let txid: unknown;
      switch (account.wallet) {
        case "Leather": {
          const provider = window.LeatherProvider;
          if (!provider) throw new BWAError(Code.WALLET_NOT_FOUND, "Leather is unavailable.");
          const response = await provider.request("sendTransfer", {
            recipients: [{ address, amount: String(amount) }], network,
          });
          if (response?.error) throw response.error;
          txid = response?.result?.txid;
          break;
        }
        case "Xverse": {
          const response = await Wallet.request("sendTransfer", { recipients: [{ address, amount }] });
          if (response.status === "error") {
            if (response.error.code === -32000) throw new BWAError(Code.USER_REJECTED, "Payment declined.");
            throw response.error;
          }
          txid = response.result?.txid;
          break;
        }
        case "Unisat":
        case "Okx": {
          const provider = account.wallet === "Unisat" ? window.unisat : getOkxProvider(window, network, { fractal });
          if (!provider?.sendBitcoin) throw new BWAError(Code.WALLET_NOT_FOUND, "Payment provider unavailable.");
          if (provider.getNetwork) {
            const active = await provider.getNetwork();
            const current = store.getState().general;
            if (!matchesProviderNetwork(active, network) ||
                current.network !== network || current.walletDetails !== account) {
              throw new BWAError(Code.NETWORK_MISMATCH, "Wallet or network changed. Reconnect first.");
            }
          }
          txid = await provider.sendBitcoin(address, amount);
          break;
        }
        case "MagicEden": {
          const provider = (wallets.find(w => w.name === "Magic Eden")?.features["sats-connect:"] as any)?.provider;
          if (!provider) throw new BWAError(Code.WALLET_NOT_FOUND, "Magic Eden is unavailable.");
          txid = await new Promise<unknown>((resolve, reject) => {
            sendBtcTransaction({
              getProvider: async () => provider,
              payload: {
                network: { type: toSatsConnectNetwork(network) },
                senderAddress: account.cardinal,
                recipients: [{ address, amountSats: BigInt(amount) }],
              },
              onFinish: (value: any) => resolve(value?.txid ?? value),
              // This SDK also uses onCancel for transport errors.
              onCancel: () => reject(new BWAError(Code.USER_CANCELLED, "Payment interrupted. Check wallet history before retrying.")),
            }).catch(reject);
          });
          break;
        }
        case "Phantom":
          throw new BWAError(Code.UNSUPPORTED_OPERATION, "Phantom BTC payments are unsupported.");
        default:
          throw new BWAError(Code.UNSUPPORTED_WALLET, "Unsupported wallet.");
      }
      if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid)) {
        throw new BWAError(Code.PAYMENT_FAILED, uncertain);
      }
      setError(null);
      setResult(txid);
      return txid;
    } catch (reason) {
      const failure = paymentError(reason);
      setError(failure);
      bwaErrorManager.emitError(failure);
      throw failure;
    } finally {
      pending.delete(store);
      setLoading(false);
    }
  }, [store, wallets, loading]);

  return { payBTC, loading, result, error };
};
