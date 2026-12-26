"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = require("react");
const providers_1 = require("../utils/providers");
function useWalletEffect(account, disconnect, network) {
    (0, react_1.useEffect)(() => {
        var _a, _b;
        if (!account || !Object.prototype.hasOwnProperty.call(providers_1.walletNames, (_a = account.wallet) === null || _a === void 0 ? void 0 : _a.toLowerCase()))
            return;
        const id = (0, providers_1.walletId)(account.wallet);
        const provider = (0, providers_1.injected)(id, network, account.fractal);
        if (!provider)
            return;
        const cleanups = [];
        const events = id === "xverse" ? ["accountChange", "networkChange", "networkChangeV2", "disconnect"]
            : ["accountsChanged", "accountChanged", "networkChanged", "chainChanged", "disconnect"];
        const subscribe = id === "xverse" ? provider.addListener : provider.on;
        const remove = (_b = provider.removeListener) !== null && _b !== void 0 ? _b : provider.off;
        if (typeof subscribe !== "function" || (id !== "xverse" && typeof remove !== "function"))
            return;
        for (const event of events) {
            try {
                const unsubscribe = subscribe.call(provider, event, disconnect);
                if (typeof unsubscribe === "function")
                    cleanups.push(unsubscribe);
                else if (typeof remove === "function")
                    cleanups.push(() => remove.call(provider, event, disconnect));
            }
            catch (_c) {
                // Older extensions may reject unknown event names.
            }
        }
        return () => {
            for (const cleanup of cleanups) {
                try {
                    cleanup();
                }
                catch ( /* The extension may already be disconnected. */_a) { /* The extension may already be disconnected. */ }
            }
        };
    }, [account, disconnect, network]);
}
exports.default = useWalletEffect;
