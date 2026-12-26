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
exports.failure = exports.signText = exports.requestDetails = exports.checkNetwork = exports.xverse = exports.discover = exports.capabilities = exports.providerFor = exports.injected = exports.walletId = exports.walletNames = void 0;
const bip322_js_1 = require("bip322-js");
const errorHandler_1 = require("./errorHandler");
const network_1 = require("./network");
exports.walletNames = { unisat: "Unisat", xverse: "Xverse", okx: "Okx", wizz: "Wizz" };
function walletId(name) {
    const id = name === null || name === void 0 ? void 0 : name.toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(exports.walletNames, id)) {
        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_WALLET, "Choose UniSat, Xverse, OKX or Wizz.");
    }
    return id;
}
exports.walletId = walletId;
// A single boundary for extension-injected objects. Never select a different
// wallet when the requested provider or a specific operation is missing.
function injected(id, network, fractal = false) {
    var _a, _b, _c;
    if (typeof window === "undefined")
        return;
    const w = window;
    if (fractal && (network !== "mainnet" || !["okx", "unisat"].includes(id)))
        return;
    switch (id) {
        case "okx": return (0, network_1.getOkxProvider)(w, network, { fractal });
        case "xverse": return (_b = (_a = w.XverseProviders) === null || _a === void 0 ? void 0 : _a.BitcoinProvider) !== null && _b !== void 0 ? _b : (((_c = w.BitcoinProvider) === null || _c === void 0 ? void 0 : _c.isXverse) ? w.BitcoinProvider : undefined);
        case "unisat": return w.unisat;
        case "wizz": return w.wizz;
    }
}
exports.injected = injected;
function providerFor(id, network, fractal = false) {
    const provider = injected(id, network, fractal);
    if (!provider)
        throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.WALLET_NOT_FOUND, "Wallet unavailable on this network.");
    return provider;
}
exports.providerFor = providerFor;
function capabilities(id, provider) {
    if (!provider)
        return [];
    if (id === "xverse")
        return typeof provider.request === "function"
            ? ["signMessage", "signPsbt", "sendBitcoin", "ordinals", "sendInscription", "runes", "sendRune", "getRuneBalances"] : [];
    const supported = [];
    for (const name of ["signMessage", "signPsbt", "sendBitcoin"]) {
        if (typeof provider[name] === "function")
            supported.push(name);
    }
    if (typeof provider.getInscriptions === "function")
        supported.push("ordinals");
    if ((id === "unisat" || id === "okx") && typeof provider.sendInscription === "function") {
        supported.push("sendInscription");
    }
    if (id === "unisat" && typeof provider.sendRunes === "function")
        supported.push("runes", "sendRune");
    return supported;
}
exports.capabilities = capabilities;
function discover(network, fractal = false) {
    const list = [];
    for (const id of Object.keys(exports.walletNames)) {
        const provider = injected(id, network, fractal);
        const methods = capabilities(id, provider).filter(method => !fractal || method === "signMessage" || method === "signPsbt" || method === "sendBitcoin");
        if (!methods.includes("signMessage") || (id !== "xverse" && typeof provider.requestAccounts !== "function"))
            continue;
        list.push({
            connector: id, label: id === "okx" ? "OKX" : id === "unisat" ? "UniSat" : exports.walletNames[id],
            installed: true, capabilities: methods,
            logo: id === "wizz" ? "" : `https://raw.githubusercontent.com/coderixxinfotech/bitcoin-wallet-adapter/main/src/assets/btc-${id}-logo.png`,
        });
    }
    return list;
}
exports.discover = discover;
function xverse(provider, method, params) {
    var _a, _b;
    return __awaiter(this, void 0, void 0, function* () {
        if (typeof provider.request !== "function")
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Xverse RPC unavailable.");
        const response = yield provider.request(method, params);
        if (((_a = response === null || response === void 0 ? void 0 : response.error) === null || _a === void 0 ? void 0 : _a.code) === -32601)
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "This Xverse version lacks the requested method.");
        if (((_b = response === null || response === void 0 ? void 0 : response.error) === null || _b === void 0 ? void 0 : _b.code) === -32000)
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_REJECTED, "Wallet request declined.");
        if ((response === null || response === void 0 ? void 0 : response.error) || (response === null || response === void 0 ? void 0 : response.result) == null)
            throw new Error("No wallet result.");
        return response.result;
    });
}
exports.xverse = xverse;
function checkNetwork(provider, network, fractal = false) {
    var _a;
    return __awaiter(this, void 0, void 0, function* () {
        if (typeof provider.getChain === "function") {
            const chain = (_a = (yield provider.getChain())) === null || _a === void 0 ? void 0 : _a.enum;
            if (chain && !(fractal ? chain === "FRACTAL_BITCOIN_MAINNET" :
                network === "mainnet" ? chain === "BITCOIN_MAINNET" : /^BITCOIN_TESTNET(3|4)?$/.test(chain))) {
                throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Switch your wallet to the selected chain.");
            }
        }
        if (typeof provider.getNetwork === "function" &&
            !(0, network_1.matchesProviderNetwork)(yield provider.getNetwork(), network)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Switch your wallet to the selected network.");
        }
    });
}
exports.checkNetwork = checkNetwork;
function requestDetails(id, provider, network, fractal = false) {
    var _a, _b, _c, _d, _e;
    return __awaiter(this, void 0, void 0, function* () {
        let cardinal, ordinal, cardinalPubkey, ordinalPubkey;
        if (id === "xverse") {
            const { addresses } = yield xverse(provider, "getAddresses", {
                purposes: ["ordinals", "payment"], message: "Connect your Bitcoin wallet",
            });
            const payment = addresses.find((a) => a.purpose === "payment");
            const ord = addresses.find((a) => a.purpose === "ordinals");
            cardinal = payment === null || payment === void 0 ? void 0 : payment.address;
            ordinal = ord === null || ord === void 0 ? void 0 : ord.address;
            cardinalPubkey = (_a = payment === null || payment === void 0 ? void 0 : payment.publicKey) !== null && _a !== void 0 ? _a : "";
            ordinalPubkey = (_b = ord === null || ord === void 0 ? void 0 : ord.publicKey) !== null && _b !== void 0 ? _b : "";
        }
        else {
            const [account] = yield provider.requestAccounts();
            cardinal = ordinal = typeof account === "string" ? account : account === null || account === void 0 ? void 0 : account.address;
            cardinalPubkey = ordinalPubkey = (_e = (_c = account === null || account === void 0 ? void 0 : account.publicKey) !== null && _c !== void 0 ? _c : yield ((_d = provider.getPublicKey) === null || _d === void 0 ? void 0 : _d.call(provider))) !== null && _e !== void 0 ? _e : "";
        }
        if (!(0, network_1.validAddress)(cardinal, network) || !(0, network_1.validAddress)(ordinal, network)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check your wallet addresses and selected network.");
        }
        yield checkNetwork(provider, network, fractal);
        return Object.assign({ wallet: exports.walletNames[id], connected: true, cardinal, ordinal, cardinalPubkey, ordinalPubkey }, (fractal && { fractal: true }));
    });
}
exports.requestDetails = requestDetails;
function signText(id, provider, address, message, network) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!message || !(0, network_1.validAddress)(address, network))
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.VALIDATION_ERROR, "Check message and signing address.");
        const signature = id === "xverse"
            ? (yield xverse(provider, "signMessage", { address, message })).signature
            : yield provider.signMessage(message, /^(bc1|tb1)/i.test(address) ? "bip322-simple" : "ecdsa");
        if (typeof signature !== "string" || !bip322_js_1.Verifier.verifySignature(address, message, signature)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.SIGNATURE_VERIFICATION_FAILED, "Wallet signature could not be verified.");
        }
        return signature;
    });
}
exports.signText = signText;
function failure(reason, code, message) {
    if (reason instanceof errorHandler_1.BWAError)
        return reason;
    if ((reason === null || reason === void 0 ? void 0 : reason.code) === 4001)
        return new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.USER_REJECTED, "Wallet request declined.");
    return new errorHandler_1.BWAError(code, message);
}
exports.failure = failure;
