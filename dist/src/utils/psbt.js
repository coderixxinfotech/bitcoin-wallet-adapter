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
exports.signPsbt = exports.parsePsbt = void 0;
const bitcoinjs_lib_1 = require("bitcoinjs-lib");
const sats_connect_1 = require("sats-connect");
const errorHandler_1 = require("./errorHandler");
const network_1 = require("./network");
const providers_1 = require("./providers");
function parsePsbt(value, encoding) {
    try {
        if (encoding === "hex" && !/^(?:[0-9a-f]{2})+$/i.test(value))
            throw new Error();
        if (encoding === "base64" && btoa(atob(value)) !== value)
            throw new Error();
        return encoding === "hex" ? bitcoinjs_lib_1.Psbt.fromHex(value) : bitcoinjs_lib_1.Psbt.fromBase64(value);
    }
    catch (_a) {
        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.PSBT_INVALID, "Invalid " + encoding + " PSBT.");
    }
}
exports.parsePsbt = parsePsbt;
function signPsbt(id, request, assertCurrent) {
    return __awaiter(this, void 0, void 0, function* () {
        const { psbt, network, fractal, action, inputs, broadcast } = request;
        const provider = (0, providers_1.providerFor)(id, network, fractal);
        if (broadcast && (id === "xverse" || typeof provider.pushPsbt !== "function")) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Broadcast unavailable.");
        }
        if (!["sell", "buy", "dummy", "other"].includes(action) ||
            ((inputs !== undefined || id === "xverse") && !(inputs === null || inputs === void 0 ? void 0 : inputs.length))) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Specify an action and signing inputs.");
        }
        const seen = new Set();
        const signInputs = {};
        const toSignInputs = inputs === null || inputs === void 0 ? void 0 : inputs.flatMap(({ address, index, sighash }) => {
            if (!(0, network_1.validAddress)(address, network) || !Array.isArray(index) || !index.length ||
                (action === "sell" && (!Number.isInteger(sighash) || sighash < 0 || sighash > 255))) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Invalid signing input.");
            }
            return index.map(i => {
                var _a;
                if (!Number.isInteger(i) || i < 0 || i >= psbt.inputCount || seen.has(i)) {
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Duplicate or invalid input index.");
                }
                seen.add(i);
                ((_a = signInputs[address]) !== null && _a !== void 0 ? _a : (signInputs[address] = [])).push(i);
                return Object.assign({ index: i, address }, (action === "sell" && { sighashTypes: [sighash] }));
            });
        });
        const legacyInputs = inputs === null || inputs === void 0 ? void 0 : inputs.map(({ address, index, sighash }) => ({ address, signingIndexes: [...index], sigHash: sighash }));
        const check = () => {
            assertCurrent();
            if ((0, providers_1.providerFor)(id, network, fractal) !== provider)
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Provider changed.");
        };
        yield (0, providers_1.checkNetwork)(provider, network, fractal);
        check();
        let signed;
        if (id === "xverse") {
            // The modern address map cannot carry the legacy per-input sighash.
            if (action === "sell" && legacyInputs) {
                if (typeof provider.signTransaction !== "function")
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Custom sighash unavailable.");
                const result = yield new Promise((resolve, reject) => {
                    (0, sats_connect_1.signTransaction)({
                        getProvider: () => __awaiter(this, void 0, void 0, function* () { return provider; }),
                        payload: { network: { type: (0, network_1.toSatsConnectNetwork)(network) }, message: "Sign sell transaction",
                            psbtBase64: psbt.toBase64(), broadcast: false, inputsToSign: legacyInputs },
                        onFinish: response => resolve(response.psbtBase64),
                        onCancel: () => reject(new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_CANCELLED, "Signing cancelled.")),
                    }).catch(reject);
                });
                signed = parsePsbt(result, "base64");
            }
            else {
                const result = yield (0, providers_1.xverse)(provider, "signPsbt", { psbt: psbt.toBase64(), signInputs, broadcast: false });
                signed = parsePsbt(result.psbt, "base64");
            }
        }
        else {
            if (typeof provider.signPsbt !== "function")
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "PSBT signing unavailable.");
            const result = toSignInputs ? yield provider.signPsbt(psbt.toHex(), { autoFinalized: !!broadcast, toSignInputs })
                : yield provider.signPsbt(psbt.toHex());
            signed = parsePsbt(result, "hex");
        }
        check();
        if (!signed.data.globalMap.unsignedTx.toBuffer().equals(psbt.data.globalMap.unsignedTx.toBuffer())) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.PSBT_INVALID, "Wallet returned a different transaction.");
        }
        if (!broadcast)
            return signed.toHex();
        yield (0, providers_1.checkNetwork)(provider, network, fractal);
        check();
        const txid = yield provider.pushPsbt(signed.toHex());
        if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.TRANSACTION_BROADCASTING_FAILED, "Check wallet history before retrying.");
        }
        return txid;
    });
}
exports.signPsbt = signPsbt;
