"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.useWalletConnect = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const generalReducer_1 = require("../stores/reducers/generalReducer");
const errorHandler_1 = require("../utils/errorHandler");
const providers_1 = require("../utils/providers");
const session_1 = require("../utils/session");
const useDisconnect_1 = __importStar(require("./useDisconnect"));
const useWalletConnect = () => {
    const store = (0, react_redux_1.useStore)();
    const dispatch = (0, react_redux_1.useDispatch)();
    const { network, walletDetails, lastWallet, signature } = (0, react_redux_1.useSelector)((s) => s.general);
    const [isLoading, setLoading] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const [availableWallets, setAvailable] = (0, react_1.useState)([]);
    const checkAvailableWallets = (0, react_1.useCallback)(() => (0, providers_1.discover)(network), [network]);
    const reset = (0, useDisconnect_1.default)();
    const disconnect = (0, react_1.useCallback)(() => {
        reset();
        setError(null);
        setLoading(false);
    }, [reset]);
    (0, react_1.useEffect)(() => {
        const refresh = () => setAvailable(checkAvailableWallets());
        refresh();
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
    }, [checkAvailableWallets]);
    const connect = (0, react_1.useCallback)((name, options) => __awaiter(void 0, void 0, void 0, function* () {
        if (useDisconnect_1.pendingConnections.has(store))
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_CONNECTION_FAILED, "Already connecting.");
        const attempt = {};
        useDisconnect_1.pendingConnections.set(store, attempt);
        setLoading(true);
        setError(null);
        try {
            const id = (0, providers_1.walletId)(name);
            const fractal = !!(options === null || options === void 0 ? void 0 : options.fractal);
            const provider = (0, providers_1.providerFor)(id, network, fractal);
            const check = () => {
                if (useDisconnect_1.pendingConnections.get(store) !== attempt || store.getState().general.network !== network ||
                    (0, providers_1.providerFor)(id, network, fractal) !== provider) {
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Connection changed. Please reconnect.");
                }
            };
            check();
            const details = yield (0, providers_1.requestDetails)(id, provider, network, fractal);
            check();
            const message = (0, session_1.sessionMessage)(details.ordinal, network);
            const signed = yield (0, providers_1.signText)(id, provider, details.ordinal, message, network);
            check();
            yield (0, providers_1.checkNetwork)(provider, network, fractal);
            check();
            (0, session_1.saveSession)({ details, message, signature: signed });
            dispatch((0, generalReducer_1.setWalletDetails)(details));
            dispatch((0, generalReducer_1.setLastWallet)(id));
            dispatch((0, generalReducer_1.setSignature)(signed));
        }
        catch (reason) {
            const problem = (0, providers_1.failure)(reason, errorHandler_1.BWAErrorCode.WALLET_CONNECTION_FAILED, "Connection failed. Unlock the wallet and retry.");
            if (useDisconnect_1.pendingConnections.get(store) === attempt) {
                setError(problem);
                errorHandler_1.bwaErrorManager.emitError(problem);
            }
            throw problem;
        }
        finally {
            if (useDisconnect_1.pendingConnections.get(store) === attempt)
                useDisconnect_1.pendingConnections.delete(store);
            setLoading(false);
        }
    }), [store, network, dispatch]);
    (0, react_1.useEffect)(() => {
        if (walletDetails || useDisconnect_1.pendingConnections.has(store))
            return;
        const session = (0, session_1.readSession)();
        if (!session)
            return;
        if (!(0, session_1.validSession)(session, network)) {
            (0, session_1.clearSession)();
            return;
        }
        (0, session_1.saveSession)(session);
        dispatch((0, generalReducer_1.setWalletDetails)(session.details));
        dispatch((0, generalReducer_1.setLastWallet)((0, providers_1.walletId)(session.details.wallet)));
    }, [walletDetails, network, dispatch, store]);
    // Retained for consumers using the old connection-only hook.
    const refreshBalance = (0, react_1.useCallback)(() => __awaiter(void 0, void 0, void 0, function* () { }), []);
    return { isConnected: !!(walletDetails === null || walletDetails === void 0 ? void 0 : walletDetails.connected), isLoading, error, signature: signature || null,
        currentWallet: walletDetails, lastWallet, availableWallets, meWallets: [], connect,
        disconnect, checkAvailableWallets, refreshBalance };
};
exports.useWalletConnect = useWalletConnect;
