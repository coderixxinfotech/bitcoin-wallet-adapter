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
exports.useMessageSign = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const generalReducer_1 = require("../stores/reducers/generalReducer");
const errorHandler_1 = require("../utils/errorHandler");
const providers_1 = require("../utils/providers");
function useMessageSign() {
    const store = (0, react_redux_1.useStore)();
    const dispatch = (0, react_redux_1.useDispatch)();
    const [loading, setLoading] = (0, react_1.useState)(false);
    const [result, setResult] = (0, react_1.useState)(null);
    const [error, setError] = (0, react_1.useState)(null);
    const signMessage = (0, react_1.useCallback)((options) => __awaiter(this, void 0, void 0, function* () {
        var _a;
        setLoading(true);
        setError(null);
        setResult(null);
        try {
            const { network, walletDetails } = store.getState().general;
            const id = (0, providers_1.walletId)(options.wallet);
            const { address, message } = options;
            const fractal = (_a = options.fractal) !== null && _a !== void 0 ? _a : walletDetails === null || walletDetails === void 0 ? void 0 : walletDetails.fractal;
            if (walletDetails && ((0, providers_1.walletId)(walletDetails.wallet) !== id || !!walletDetails.fractal !== !!fractal)) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check your selected wallet and network.");
            }
            const provider = (0, providers_1.providerFor)(id, network, fractal);
            const check = () => {
                const current = store.getState().general;
                if (current.network !== network || current.walletDetails !== walletDetails || (0, providers_1.providerFor)(id, network, fractal) !== provider) {
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Wallet changed during signing.");
                }
            };
            yield (0, providers_1.checkNetwork)(provider, network, fractal);
            check();
            const signed = yield (0, providers_1.signText)(id, provider, address, message, network);
            check();
            setResult(signed);
            dispatch((0, generalReducer_1.setSignature)(signed));
        }
        catch (cause) {
            const problem = (0, providers_1.failure)(cause, errorHandler_1.BWAErrorCode.MESSAGE_SIGNING_FAILED, "Message signing failed.");
            setError(problem);
            errorHandler_1.bwaErrorManager.emitError(problem);
        }
        finally {
            setLoading(false);
        }
    }), [store, dispatch]);
    return { signMessage, loading, result, error };
}
exports.useMessageSign = useMessageSign;
