"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// What happens in this file:
// - Subscribes to wallet provider events to auto-disconnect on account/network changes
// - Relies solely on Redux network (redux_network) instead of a separate network prop
const react_1 = require("react");
const useWalletEffect = (walletDetails, disconnect, redux_network) => {
    (0, react_1.useEffect)(() => {
        const listeners = [];
        const addListener = (obj, events) => {
            if (!(obj === null || obj === void 0 ? void 0 : obj.on) || !(obj === null || obj === void 0 ? void 0 : obj.removeListener))
                return;
            events.forEach((event) => {
                obj.on(event, disconnect);
                listeners.push({
                    remove: () => obj.removeListener(event, disconnect),
                });
            });
        };
        if (walletDetails) {
            const wallet = walletDetails.wallet.toLowerCase();
            if (wallet === "okx") {
                const okx = window.okxwallet;
                addListener(redux_network === "testnet" ? okx === null || okx === void 0 ? void 0 : okx.bitcoinTestnet : okx === null || okx === void 0 ? void 0 : okx.bitcoin, ["accountsChanged", "accountChanged"]);
            }
            else if (wallet === "unisat") {
                const unisat = window.unisat;
                if (unisat)
                    addListener(unisat, ["accountsChanged", "networkChanged"]);
            }
        }
        // Cleanup function
        return () => {
            listeners.forEach((listener) => listener.remove());
        };
    }, [walletDetails, redux_network, disconnect]);
};
exports.default = useWalletEffect;
