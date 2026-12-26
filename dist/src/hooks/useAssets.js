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
exports.useRunes = exports.useOrdinals = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const errorHandler_1 = require("../utils/errorHandler");
const providers_1 = require("../utils/providers");
const usePayBTC_1 = require("./usePayBTC");
function useInventory() {
    const store = (0, react_redux_1.useStore)();
    return (0, react_1.useCallback)((kind, offset = 0, limit = 20) => __awaiter(this, void 0, void 0, function* () {
        const { walletDetails: account, network } = store.getState().general;
        if (!(account === null || account === void 0 ? void 0 : account.connected))
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_CONNECTED, "Connect a wallet first.");
        const id = (0, providers_1.walletId)(account.wallet);
        const provider = (0, providers_1.providerFor)(id, network, account.fractal);
        if (account.fractal || !(0, providers_1.capabilities)(id, provider).includes(kind)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "This wallet does not expose the requested inventory.");
        }
        yield (0, providers_1.checkNetwork)(provider, network);
        const assertCurrent = () => {
            const current = store.getState().general;
            if (current.network !== network || current.walletDetails !== account) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Account changed. Refresh the inventory.");
            }
        };
        assertCurrent();
        const data = kind === "getRuneBalances" ? yield (0, providers_1.xverse)(provider, "runes_getBalance", null)
            : id === "xverse" ? yield (0, providers_1.xverse)(provider, "ord_getInscriptions", { offset, limit })
                : yield provider.getInscriptions(offset, limit);
        assertCurrent();
        return data;
    }), [store]);
}
function useOrdinals() {
    const read = useInventory();
    const _a = (0, usePayBTC_1.useTransfer)(), { send } = _a, state = __rest(_a, ["send"]);
    const getInscriptions = (0, react_1.useCallback)((offset = 0, limit = 20) => __awaiter(this, void 0, void 0, function* () {
        var _b;
        if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Use a nonnegative offset and a limit from 1 to 100.");
        }
        const data = yield read("ordinals", offset, limit);
        const list = (_b = data === null || data === void 0 ? void 0 : data.list) !== null && _b !== void 0 ? _b : data === null || data === void 0 ? void 0 : data.inscriptions;
        if (!Array.isArray(list) || !Number.isSafeInteger(data.total) || data.total < 0 ||
            list.some(item => typeof (item === null || item === void 0 ? void 0 : item.inscriptionId) !== "string")) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_ERROR, "Invalid inscription inventory.");
        }
        return { total: data.total, list };
    }), [read]);
    const sendInscription = (0, react_1.useCallback)((data) => send({ kind: "sendInscription", data: Object.assign({}, data) }), [send]);
    return Object.assign({ getInscriptions, sendInscription }, state);
}
exports.useOrdinals = useOrdinals;
function useRunes() {
    const read = useInventory();
    const _a = (0, usePayBTC_1.useTransfer)(), { send } = _a, state = __rest(_a, ["send"]);
    const getRuneBalances = (0, react_1.useCallback)(() => __awaiter(this, void 0, void 0, function* () {
        const data = yield read("getRuneBalances");
        if (!Array.isArray(data === null || data === void 0 ? void 0 : data.balances) || data.balances.some((b) => typeof (b === null || b === void 0 ? void 0 : b.runeName) !== "string" || typeof b.amount !== "string" || !Number.isInteger(b.divisibility))) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_ERROR, "Invalid Rune balances.");
        }
        return data.balances;
    }), [read]);
    const sendRune = (0, react_1.useCallback)((data) => send({ kind: "sendRune", data: Object.assign({}, data) }), [send]);
    return Object.assign({ getRuneBalances, sendRune }, state);
}
exports.useRunes = useRunes;
