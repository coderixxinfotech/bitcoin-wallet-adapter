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
exports.usePayBTC = exports.useTransfer = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const errorHandler_1 = require("../utils/errorHandler");
const network_1 = require("../utils/network");
const providers_1 = require("../utils/providers");
const pending = new WeakSet();
const uncertain = "Payment outcome unknown. Check wallet history before retrying.";
function validate(request, network, id) {
    if (!(0, network_1.validAddress)(request.data.address, network)) {
        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Check the recipient address and network.");
    }
    switch (request.kind) {
        case "sendBitcoin": {
            const { amount, network: override } = request.data;
            if (override !== undefined && override !== network)
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check payment network.");
            if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 2100000000000000) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Enter positive, whole satoshis.");
            }
            break;
        }
        case "sendInscription":
            if (!/^[a-f0-9]{64}i(0|[1-9]\d*)$/i.test(request.data.inscriptionId)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Invalid inscription ID.");
            }
            break;
        case "sendRune": {
            const { amount, runeName, runeId } = request.data;
            if (typeof amount !== "string" || !/^(0|[1-9]\d*)(\.\d+)?$/.test(amount) || !/[1-9]/.test(amount)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Supply an exact positive Rune amount as a decimal string.");
            }
            if (id === "xverse" ? runeId !== undefined || !runeName || !/^[A-Z]+([•.][A-Z]+)*$/.test(runeName)
                : runeName !== undefined || !runeId || !/^\d+:\d+$/.test(runeId)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Xverse needs a Rune name. UniSat needs a block:transaction Rune ID.");
            }
        }
    }
}
function useTransfer() {
    const store = (0, react_redux_1.useStore)();
    const [loading, setLoading] = (0, react_1.useState)(false);
    const [result, setResult] = (0, react_1.useState)(null);
    const [error, setError] = (0, react_1.useState)(null);
    const send = (0, react_1.useCallback)((request) => __awaiter(this, void 0, void 0, function* () {
        var _a;
        if (pending.has(store)) {
            const busy = errorHandler_1.bwaErrorManager.createAndEmitError(errorHandler_1.BWAErrorCode.PAYMENT_FAILED, "A payment is already pending.");
            if (!loading)
                setError(busy);
            throw busy;
        }
        pending.add(store);
        setLoading(true);
        setResult(null);
        setError(null);
        try {
            const { walletDetails: account, network } = store.getState().general;
            if (!(account === null || account === void 0 ? void 0 : account.connected))
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_CONNECTED, "Connect a wallet first.");
            const id = (0, providers_1.walletId)(account.wallet);
            const fractal = !!account.fractal;
            if (!(0, network_1.validAddress)(account.cardinal, network) ||
                (request.kind === "sendBitcoin" && request.data.fractal !== undefined && request.data.fractal !== fractal)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Reconnect on the selected chain.");
            }
            const provider = (0, providers_1.providerFor)(id, network, fractal);
            if (!(0, providers_1.capabilities)(id, provider).includes(request.kind) || (fractal && request.kind !== "sendBitcoin")) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "This wallet does not support the requested transfer.");
            }
            validate(request, network, id);
            yield (0, providers_1.checkNetwork)(provider, network, fractal);
            const current = store.getState().general;
            if (current.network !== network || current.walletDetails !== account || (0, providers_1.providerFor)(id, network, fractal) !== provider) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Wallet or network changed. Reconnect first.");
            }
            const { address } = request.data;
            let response;
            switch (request.kind) {
                case "sendBitcoin": {
                    const { amount } = request.data;
                    response = id === "xverse" ? yield (0, providers_1.xverse)(provider, "sendTransfer", { recipients: [{ address, amount }] })
                        : yield provider.sendBitcoin(address, amount);
                    break;
                }
                case "sendInscription": {
                    const { inscriptionId } = request.data;
                    response = id === "xverse" ? yield (0, providers_1.xverse)(provider, "ord_sendInscriptions", { transfers: [{ address, inscriptionId }] })
                        : yield provider.sendInscription(address, inscriptionId);
                    break;
                }
                case "sendRune": {
                    const { amount, runeName, runeId } = request.data;
                    response = id === "xverse" ? yield (0, providers_1.xverse)(provider, "runes_transfer", { recipients: [{ address, runeName, amount }] })
                        : yield provider.sendRunes(address, runeId, amount);
                    break;
                }
            }
            const txid = (_a = response === null || response === void 0 ? void 0 : response.txid) !== null && _a !== void 0 ? _a : response;
            if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid))
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.PAYMENT_FAILED, uncertain);
            setError(null);
            setResult(txid);
            return txid;
        }
        catch (reason) {
            const problem = (0, providers_1.failure)(reason, errorHandler_1.BWAErrorCode.PAYMENT_FAILED, uncertain);
            setError(problem);
            errorHandler_1.bwaErrorManager.emitError(problem);
            throw problem;
        }
        finally {
            pending.delete(store);
            setLoading(false);
        }
    }), [store, loading]);
    return { send, loading, result, error };
}
exports.useTransfer = useTransfer;
function usePayBTC() {
    const _a = useTransfer(), { send } = _a, state = __rest(_a, ["send"]);
    const payBTC = (0, react_1.useCallback)((data) => send({ kind: "sendBitcoin", data: Object.assign({}, data) }), [send]);
    return Object.assign({ payBTC }, state);
}
exports.usePayBTC = usePayBTC;
