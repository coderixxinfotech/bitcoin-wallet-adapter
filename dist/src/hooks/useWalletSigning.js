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
Object.defineProperty(exports, "__esModule", { value: true });
exports.useWalletSigning = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const bip322_js_1 = require("bip322-js");
const generalReducer_1 = require("../stores/reducers/generalReducer");
const errorHandler_1 = require("../utils/errorHandler");
const providers_1 = require("../utils/providers");
const psbt_1 = require("../utils/psbt");
function useWalletSigning() {
    const store = (0, react_redux_1.useStore)();
    const dispatch = (0, react_redux_1.useDispatch)();
    const lastSignature = (0, react_redux_1.useSelector)((state) => state.general.signature || null);
    const [isLoading, setLoading] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const run = (0, react_1.useCallback)((code, operation) => __awaiter(this, void 0, void 0, function* () {
        setLoading(true);
        setError(null);
        try {
            return yield operation();
        }
        catch (cause) {
            const problem = (0, providers_1.failure)(cause, code, "Wallet request failed.");
            setError(problem);
            errorHandler_1.bwaErrorManager.emitError(problem);
            throw problem;
        }
        finally {
            setLoading(false);
        }
    }), []);
    const context = (0, react_1.useCallback)(() => {
        const { walletDetails: account, network } = store.getState().general;
        if (!(account === null || account === void 0 ? void 0 : account.connected))
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_CONNECTED, "Connect a wallet first.");
        const check = () => {
            const current = store.getState().general;
            if (current.network !== network || current.walletDetails !== account)
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Wallet changed.");
        };
        return { id: (0, providers_1.walletId)(account.wallet), network, fractal: account.fractal, check };
    }, [store]);
    const signMessage = (0, react_1.useCallback)((options) => run(errorHandler_1.BWAErrorCode.MESSAGE_SIGNING_FAILED, () => __awaiter(this, void 0, void 0, function* () {
        const { id, network, fractal, check } = context();
        const { address, message } = options;
        if (id !== (0, providers_1.walletId)(options.wallet) || network !== options.network ||
            (options.fractal !== undefined && options.fractal !== !!fractal)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check your selected wallet and network.");
        }
        const provider = (0, providers_1.providerFor)(id, network, fractal);
        yield (0, providers_1.checkNetwork)(provider, network, fractal);
        check();
        const signature = yield (0, providers_1.signText)(id, provider, address, message, network);
        check();
        dispatch((0, generalReducer_1.setSignature)(signature));
        return signature;
    })), [context, dispatch, run]);
    const signPSBT = (0, react_1.useCallback)((hex, options) => run(errorHandler_1.BWAErrorCode.PSBT_SIGNING_FAILED, () => __awaiter(this, void 0, void 0, function* () {
        const { id, network, fractal, check } = context();
        return (0, psbt_1.signPsbt)(id, { network, fractal, psbt: (0, psbt_1.parsePsbt)(hex, "hex"), action: "other",
            inputs: options === null || options === void 0 ? void 0 : options.inputs, broadcast: (options === null || options === void 0 ? void 0 : options.broadcast) === true }, check);
    })), [context, run]);
    const verifyMessage = (0, react_1.useCallback)((message, signature, address) => __awaiter(this, void 0, void 0, function* () {
        try {
            return bip322_js_1.Verifier.verifySignature(address, message, signature);
        }
        catch (_a) {
            return false;
        }
    }), []);
    const clearSignature = (0, react_1.useCallback)(() => { dispatch((0, generalReducer_1.setSignature)("")); setError(null); }, [dispatch]);
    const signTransaction = (0, react_1.useCallback)(() => run(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, () => __awaiter(this, void 0, void 0, function* () {
        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Use signPSBT for signing or payBTC for a payment.");
    })), [run]);
    return { lastSignature, isLoading, error, signMessage, signPSBT, verifyMessage, clearSignature, signTransaction };
}
exports.useWalletSigning = useWalletSigning;
