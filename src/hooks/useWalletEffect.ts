// What happens in this file:
// - Subscribes to wallet provider events to auto-disconnect on account/network changes
// - Relies solely on Redux network (redux_network) instead of a separate network prop
import { useEffect } from "react";

interface WalletDetails {
  wallet: string;
}

const useWalletEffect = (
  walletDetails: WalletDetails | null,
  disconnect: () => void,
  redux_network?: string
) => {
  useEffect(() => {
    const listeners: Array<{ remove: () => void }> = [];

    const addListener = (obj: any, events: string[]) => {
      if (!obj?.on || !obj?.removeListener) return;
      events.forEach((event) => {
        obj.on(event, disconnect);
        listeners.push({
          remove: () => obj.removeListener(event, disconnect),
        });
      });
    };

    if (walletDetails) {
      const wallet = walletDetails.wallet.toLowerCase() as string;

      if (wallet === "okx") {
        const okx = (window as any).okxwallet;
        addListener(redux_network === "testnet" ? okx?.bitcoinTestnet : okx?.bitcoin,
          ["accountsChanged", "accountChanged"]);
      } else if (wallet === "unisat") {
        const unisat = (window as any).unisat;
        if (unisat) addListener(unisat, ["accountsChanged", "networkChanged"]);
      }
    }

    // Cleanup function
    return () => {
      listeners.forEach((listener) => listener.remove());
    };
  }, [walletDetails, redux_network, disconnect]);
};

export default useWalletEffect;
