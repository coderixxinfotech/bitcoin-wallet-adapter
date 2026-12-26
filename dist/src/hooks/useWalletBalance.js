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
exports.useWalletBalance = void 0;
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const bitcoinPriceReducer_1 = require("../stores/reducers/bitcoinPriceReducer");
const network_1 = require("../utils/network");
const errorHandler_1 = require("../utils/errorHandler");
const unavailable = {
    btc: null, usd: null, confirmed: null, unconfirmed: null, total: null,
};
function satoshis(value, signed = false) {
    const n = typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : value;
    if (typeof n !== "number" || !Number.isSafeInteger(n) || (!signed && n < 0)) {
        throw new Error("Invalid balance response");
    }
    return n;
}
function fromSats(total, confirmed, unconfirmed) {
    const btc = satoshis(total) / 1e8;
    return {
        btc, total: btc, usd: null,
        confirmed: confirmed === undefined ? null : satoshis(confirmed) / 1e8,
        unconfirmed: unconfirmed === undefined ? null : satoshis(unconfirmed, true) / 1e8,
    };
}
function readBalance(wallet, address, network, allowExplorer, signal) {
    var _a, _b;
    return __awaiter(this, void 0, void 0, function* () {
        if (!(0, network_1.validAddress)(address, network)) {
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check the connected address and network.");
        }
        if (wallet.toLowerCase() === "unisat") {
            const provider = window.unisat;
            if (provider === null || provider === void 0 ? void 0 : provider.getNetwork) {
                const active = yield provider.getNetwork();
                if (!(0, network_1.matchesProviderNetwork)(active, network)) {
                    throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_MISMATCH, "Check the UniSat network.");
                }
            }
            const value = yield provider.getBalance();
            return fromSats(value.total, value.confirmed, value.unconfirmed);
        }
        if (wallet.toLowerCase() === "leather" && window.LeatherProvider) {
            try {
                const { result } = yield window.LeatherProvider.request("getBalance");
                const item = result === null || result === void 0 ? void 0 : result.find((entry) => entry.symbol === "BTC" || entry.currency === "BTC");
                if (item)
                    return fromSats(satoshis((_b = (_a = item.total) !== null && _a !== void 0 ? _a : item.amount) !== null && _b !== void 0 ? _b : item.balance));
            }
            catch (_c) {
                // Some Leather versions do not expose BTC balances.
            }
        }
        if (!allowExplorer)
            throw new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.UNSUPPORTED_OPERATION, "Explorer lookups disabled.");
        const chain = network === "testnet" ? "test3" : "main";
        const response = yield fetch(`https://api.blockcypher.com/v1/btc/${chain}/addrs/${address}/balance`, { signal });
        if (!response.ok)
            throw new Error("Explorer unavailable");
        const data = yield response.json();
        const confirmed = satoshis(data.balance);
        const unconfirmed = satoshis(data.unconfirmed_balance, true);
        return fromSats(confirmed + unconfirmed, confirmed, unconfirmed);
    });
}
const useWalletBalance = ({ allowExplorer = true } = {}) => {
    const account = (0, react_redux_1.useSelector)((state) => state.general.walletDetails);
    const network = (0, react_redux_1.useSelector)((state) => state.general.network);
    const btcPrice = (0, react_redux_1.useSelector)((state) => { var _a, _b; return (_b = (_a = state.bitcoinPrice.data) === null || _a === void 0 ? void 0 : _a.averagePrice) !== null && _b !== void 0 ? _b : null; });
    const [snapshot, setSnapshot] = (0, react_1.useState)(null);
    const [isLoading, setIsLoading] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const active = (0, react_1.useRef)(null);
    const fetchBalance = (0, react_1.useCallback)(() => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        (_a = active.current) === null || _a === void 0 ? void 0 : _a.abort();
        active.current = null;
        setError(null);
        setSnapshot(null);
        if (!(account === null || account === void 0 ? void 0 : account.connected) || !account.cardinal) {
            setIsLoading(false);
            return;
        }
        const request = new AbortController();
        active.current = request;
        setIsLoading(true);
        const timer = setTimeout(() => request.abort(), 15000);
        try {
            const data = yield Promise.race([
                readBalance(account.wallet, account.cardinal, network, allowExplorer, request.signal),
                new Promise((_, reject) => request.signal.addEventListener("abort", () => reject(new Error("Lookup interrupted")), { once: true })),
            ]);
            if (active.current === request)
                setSnapshot({ account, network, data });
        }
        catch (reason) {
            if (active.current === request) {
                setError(reason instanceof errorHandler_1.BWAError ? reason :
                    new errorHandler_1.BWAError(errorHandler_1.BWAErrorCode.NETWORK_ERROR, "Balance unavailable. Try again."));
            }
        }
        finally {
            clearTimeout(timer);
            if (active.current === request) {
                active.current = null;
                setIsLoading(false);
            }
        }
    }), [account, network, allowExplorer]);
    (0, react_1.useEffect)(() => {
        void fetchBalance();
        return () => {
            var _a;
            (_a = active.current) === null || _a === void 0 ? void 0 : _a.abort();
            active.current = null;
        };
    }, [fetchBalance]);
    const convertToUSD = (0, react_1.useCallback)((amount) => btcPrice === null ? null : amount * btcPrice, [btcPrice]);
    const formatBalance = (0, react_1.useCallback)((amount, decimals = 8) => amount === 0 ? "0" : amount.toFixed(amount < 0.001 ? decimals : amount >= 1 ? 4 : 6), []);
    // Price refresh is managed centrally by useBitcoinPrice.
    const dispatch = (0, react_redux_1.useDispatch)();
    const refreshPrice = (0, react_1.useCallback)(() => __awaiter(void 0, void 0, void 0, function* () { yield dispatch((0, bitcoinPriceReducer_1.fetchBitcoinPrice)()); }), [dispatch]);
    const current = snapshot && snapshot.account === account && snapshot.network === network
        ? snapshot.data : unavailable;
    const balance = Object.assign(Object.assign({}, current), { usd: current.btc === null ? null : convertToUSD(current.btc) });
    return { balance, btcPrice, isLoading, error, fetchBalance, refreshPrice, formatBalance, convertToUSD };
};
exports.useWalletBalance = useWalletBalance;
