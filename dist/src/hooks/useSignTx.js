"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.useSignTx = exports.useLegacySign = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const errorHandler_1 = require("../utils/errorHandler");
const providers_1 = require("../utils/providers");
const psbt_1 = require("../utils/psbt");
// Individual wallet hooks historically worked outside WalletProvider.
function useLegacySign(target, store) {
    const [loading, setLoading] = (0, react_1.useState)(false);
    const [result, setResult] = (0, react_1.useState)(null);
    const [error, setError] = (0, react_1.useState)(null);
    const sign = (0, react_1.useCallback)((options) => __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        setLoading(true);
        setResult(null);
        setError(null);
        try {
            const state = store === null || store === void 0 ? void 0 : store.getState().general;
            const account = state === null || state === void 0 ? void 0 : state.walletDetails;
            const network = (_a = state === null || state === void 0 ? void 0 : state.network) !== null && _a !== void 0 ? _a : options.network;
            if (!target && !(account === null || account === void 0 ? void 0 : account.connected))
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_CONNECTED, "Connect a wallet first.");
            const id = target !== null && target !== void 0 ? target : (0, providers_1.walletId)(account.wallet);
            if (network !== options.network || (account && ((0, providers_1.walletId)(account.wallet) !== id ||
                (options.fractal !== undefined && options.fractal !== !!account.fractal)))) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check your selected wallet and network.");
            }
            if (!((_b = options.inputs) === null || _b === void 0 ? void 0 : _b.length))
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Specify signing inputs.");
            const psbt = (0, psbt_1.parsePsbt)(options.psbt, target && target !== "xverse" ? "hex" : "base64");
            const hex = yield (0, psbt_1.signPsbt)(id, Object.assign(Object.assign({}, options), { psbt, fractal: (_c = options.fractal) !== null && _c !== void 0 ? _c : account === null || account === void 0 ? void 0 : account.fractal, broadcast: false }), () => {
                if (!store)
                    return;
                const current = store.getState().general;
                if (current.network !== network || current.walletDetails !== account)
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Wallet changed.");
            });
            setResult((0, psbt_1.parsePsbt)(hex, "hex").toBase64());
        }
        catch (cause) {
            const problem = (0, providers_1.failure)(cause, errorHandler_1.BWAErrorCode.PSBT_SIGNING_FAILED, "PSBT signing failed.");
            setError(problem);
            errorHandler_1.bwaErrorManager.emitError(problem);
        }
        finally {
            setLoading(false);
        }
    }), [store, target]);
    return { sign, loading, result, error };
}
exports.useLegacySign = useLegacySign;
function useSignTx() {
    const store = (0, react_redux_1.useStore)();
    const _a = useLegacySign(undefined, store), { sign } = _a, state = __rest(_a, ["sign"]);
    return Object.assign({ signTx: sign }, state);
}
exports.useSignTx = useSignTx;
