import { useEffect } from "react";
import { injected, walletId, walletNames } from "../utils/providers";
import type { Network } from "../utils/network";
import type { WalletDetails } from "../types";

export default function useWalletEffect(account: WalletDetails | null, disconnect: () => void, network: Network) {
  useEffect(() => {
    if (!account || !Object.prototype.hasOwnProperty.call(walletNames, account.wallet?.toLowerCase())) return;
    const id = walletId(account.wallet);
    const provider = injected(id, network, account.fractal);
    if (!provider) return;
    const cleanups: Array<() => void> = [];
    const events = id === "xverse" ? ["accountChange", "networkChange", "networkChangeV2", "disconnect"]
      : ["accountsChanged", "accountChanged", "networkChanged", "chainChanged", "disconnect"];
    const subscribe = id === "xverse" ? provider.addListener : provider.on;
    const remove = provider.removeListener ?? provider.off;
    if (typeof subscribe !== "function" || (id !== "xverse" && typeof remove !== "function")) return;
    for (const event of events) {
      try {
        const unsubscribe = subscribe.call(provider, event, disconnect);
        if (typeof unsubscribe === "function") cleanups.push(unsubscribe);
        else if (typeof remove === "function") cleanups.push(() => remove.call(provider, event, disconnect));
      } catch {
        // Older extensions may reject unknown event names.
      }
    }
    return () => {
      for (const cleanup of cleanups) {
        try { cleanup(); } catch { /* The extension may already be disconnected. */ }
      }
    };
  }, [account, disconnect, network]);
}
