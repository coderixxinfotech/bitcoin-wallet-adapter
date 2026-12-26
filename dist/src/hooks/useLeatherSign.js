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
exports.useLeatherSign = void 0;
const react_1 = require("react");
const errorHandler_1 = require("../utils/errorHandler");
/** @deprecated Leather is no longer supported. Use useSignTx with an active provider. */
function useLeatherSign(_options) {
    const [error, setError] = (0, react_1.useState)(null);
    const sign = (0, react_1.useCallback)(() => __awaiter(this, void 0, void 0, function* () {
        setError(new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_WALLET, "Leather is no longer supported."));
    }), []);
    return { sign, error, loading: false, result: null };
}
exports.useLeatherSign = useLeatherSign;
