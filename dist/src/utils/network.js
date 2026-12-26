"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchesProviderNetwork = exports.validAddress = exports.getOkxProvider = exports.toLeatherNetwork = exports.toSatsConnectNetwork = exports.validateAddressesMatchNetwork = exports.inferAddressNetwork = exports.STORAGE_KEY_NETWORK = void 0;
const bitcoinjs_lib_1 = require("bitcoinjs-lib");
// What happens in this file:
// - Network helpers for mapping and validation
// - Infer network from Bitcoin address
// - Map library network to provider-specific formats
const sats_connect_1 = require("sats-connect");
exports.STORAGE_KEY_NETWORK = "bwa_network";
function inferAddressNetwork(address) {
    if (!address)
        return "unknown";
    const a = address.trim().toLowerCase();
    // Bech32
    if (a.startsWith("bc1"))
        return "mainnet";
    if (a.startsWith("tb1") || a.startsWith("bcrt1"))
        return "testnet"; // include regtest as testnet-like
    // Legacy P2PKH / P2SH
    if (a.startsWith("1") || a.startsWith("3"))
        return "mainnet";
    if (a.startsWith("m") || a.startsWith("n") || a.startsWith("2"))
        return "testnet";
    return "unknown";
}
exports.inferAddressNetwork = inferAddressNetwork;
function validateAddressesMatchNetwork(addresses, expected) {
    return addresses.length > 0 && addresses.every(value => !!value && validAddress(value, expected));
}
exports.validateAddressesMatchNetwork = validateAddressesMatchNetwork;
function toSatsConnectNetwork(n) {
    return n === "testnet" ? sats_connect_1.BitcoinNetworkType.Testnet : sats_connect_1.BitcoinNetworkType.Mainnet;
}
exports.toSatsConnectNetwork = toSatsConnectNetwork;
function toLeatherNetwork(n) {
    return n;
}
exports.toLeatherNetwork = toLeatherNetwork;
function getOkxProvider(win, n, opts) {
    if (!(win === null || win === void 0 ? void 0 : win.okxwallet))
        return null;
    if (opts === null || opts === void 0 ? void 0 : opts.fractal)
        return win.okxwallet.fractalBitcoin;
    return n === "testnet" ? win.okxwallet.bitcoinTestnet : win.okxwallet.bitcoin;
}
exports.getOkxProvider = getOkxProvider;
function validAddress(value, network) {
    if (network !== "mainnet" && network !== "testnet")
        return false;
    if (typeof value !== "string" || !value || value.length > 90)
        return false;
    try {
        bitcoinjs_lib_1.address.toOutputScript(value, network === "testnet" ? bitcoinjs_lib_1.networks.testnet : bitcoinjs_lib_1.networks.bitcoin);
        return true;
    }
    catch (_a) {
        return false;
    }
}
exports.validAddress = validAddress;
function matchesProviderNetwork(active, selected) {
    return active === selected || (active === "livenet" && selected === "mainnet");
}
exports.matchesProviderNetwork = matchesProviderNetwork;
