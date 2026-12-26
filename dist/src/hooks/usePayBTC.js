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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.usePayBTC = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const sats_connect_1 = require("sats-connect");
const react_2 = require("@wallet-standard/react");
const sats_connect_v2_1 = __importDefault(require("sats-connect-v2"));
const errorHandler_1 = require("../utils/errorHandler");
const network_1 = require("../utils/network");
// React state alone cannot lock two clicks in one tick or two mounted buttons.
const pending = new WeakSet();
const uncertain = "Payment outcome unknown. Check wallet history before retrying.";
function paymentError(reason) {
    if (reason instanceof errorHandler_1.BWAError)
        return reason;
    const code = reason === null || reason === void 0 ? void 0 : reason.code;
    if (code === 4001) {
        return new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_REJECTED, "Payment declined.");
    }
    return new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.PAYMENT_FAILED, uncertain);
}
const usePayBTC = () => {
    const { wallets } = (0, react_2.useWallets)();
    const store = (0, react_redux_1.useStore)();
    const [loading, setLoading] = (0, react_1.useState)(false);
    const [result, setResult] = (0, react_1.useState)(null);
    const [error, setError] = (0, react_1.useState)(null);
    const payBTC = (0, react_1.useCallback)((options) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c, _d;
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
            const { address, amount, fractal } = options;
            if ((options.network !== undefined && options.network !== network) ||
                (fractal && (network !== "mainnet" || account.wallet !== "Okx")) ||
                !(0, network_1.validAddress)(account.cardinal, network)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Reconnect on the selected network.");
            }
            if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 2100000000000000 ||
                !(0, network_1.validAddress)(address, network)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Check the recipient network and whole satoshi amount.");
            }
            let txid;
            switch (account.wallet) {
                case "Leather": {
                    const provider = window.LeatherProvider;
                    if (!provider)
                        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_FOUND, "Leather is unavailable.");
                    const response = yield provider.request("sendTransfer", {
                        recipients: [{ address, amount: String(amount) }], network,
                    });
                    if (response === null || response === void 0 ? void 0 : response.error)
                        throw response.error;
                    txid = (_a = response === null || response === void 0 ? void 0 : response.result) === null || _a === void 0 ? void 0 : _a.txid;
                    break;
                }
                case "Xverse": {
                    const response = yield sats_connect_v2_1.default.request("sendTransfer", { recipients: [{ address, amount }] });
                    if (response.status === "error") {
                        if (response.error.code === -32000)
                            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_REJECTED, "Payment declined.");
                        throw response.error;
                    }
                    txid = (_b = response.result) === null || _b === void 0 ? void 0 : _b.txid;
                    break;
                }
                case "Unisat":
                case "Okx": {
                    const provider = account.wallet === "Unisat" ? window.unisat : (0, network_1.getOkxProvider)(window, network, { fractal });
                    if (!(provider === null || provider === void 0 ? void 0 : provider.sendBitcoin))
                        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_FOUND, "Payment provider unavailable.");
                    if (provider.getNetwork) {
                        const active = yield provider.getNetwork();
                        const current = store.getState().general;
                        if (!(0, network_1.matchesProviderNetwork)(active, network) ||
                            current.network !== network || current.walletDetails !== account) {
                            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Wallet or network changed. Reconnect first.");
                        }
                    }
                    txid = yield provider.sendBitcoin(address, amount);
                    break;
                }
                case "MagicEden": {
                    const provider = (_d = (_c = wallets.find(w => w.name === "Magic Eden")) === null || _c === void 0 ? void 0 : _c.features["sats-connect:"]) === null || _d === void 0 ? void 0 : _d.provider;
                    if (!provider)
                        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_FOUND, "Magic Eden is unavailable.");
                    txid = yield new Promise((resolve, reject) => {
                        (0, sats_connect_1.sendBtcTransaction)({
                            getProvider: () => __awaiter(void 0, void 0, void 0, function* () { return provider; }),
                            payload: {
                                network: { type: (0, network_1.toSatsConnectNetwork)(network) },
                                senderAddress: account.cardinal,
                                recipients: [{ address, amountSats: BigInt(amount) }],
                            },
                            onFinish: (value) => { var _a; return resolve((_a = value === null || value === void 0 ? void 0 : value.txid) !== null && _a !== void 0 ? _a : value); },
                            // This SDK also uses onCancel for transport errors.
                            onCancel: () => reject(new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Payment interrupted. Check wallet history before retrying.")),
                        }).catch(reject);
                    });
                    break;
                }
                case "Phantom":
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Phantom BTC payments are unsupported.");
                default:
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_WALLET, "Unsupported wallet.");
            }
            if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.PAYMENT_FAILED, uncertain);
            }
            setError(null);
            setResult(txid);
            return txid;
        }
        catch (reason) {
            const failure = paymentError(reason);
            setError(failure);
            errorHandler_1.bwaErrorManager.emitError(failure);
            throw failure;
        }
        finally {
            pending.delete(store);
            setLoading(false);
        }
    }), [store, wallets, loading]);
    return { payBTC, loading, result, error };
};
exports.usePayBTC = usePayBTC;
