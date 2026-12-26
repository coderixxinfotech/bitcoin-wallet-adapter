import { useRef, useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchBitcoinPrice } from "../stores/reducers/bitcoinPriceReducer";
import { AppDispatch, RootState } from "../stores";
import { matchesProviderNetwork, Network, validAddress } from "../utils/network";
import { BWAError, BWAErrorCode } from "../utils/errorHandler";

export interface WalletBalance {
  btc: number | null;
  usd: number | null;
  confirmed: number | null;
  unconfirmed: number | null;
  total: number | null;
}

export interface UseWalletBalanceReturn {
  // Balance State
  balance: WalletBalance;
  btcPrice: number | null;
  isLoading: boolean;
  error: Error | null;
  
  // Actions
  fetchBalance: () => Promise<void>;
  refreshPrice: () => Promise<void>;
  
  // Utilities
  formatBalance: (amount: number, decimals?: number) => string;
  convertToUSD: (btcAmount: number) => number | null;
}

interface CustomWindow extends Window {
  unisat?: any;
  LeatherProvider?: any;
}

declare const window: CustomWindow;

const unavailable: WalletBalance = {
  btc: null, usd: null, confirmed: null, unconfirmed: null, total: null,
};

function satoshis(value: unknown, signed = false): number {
  const n = typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : value;
  if (typeof n !== "number" || !Number.isSafeInteger(n) || (!signed && n < 0)) {
    throw new Error("Invalid balance response");
  }
  return n;
}

function fromSats(total: number, confirmed?: number, unconfirmed?: number): WalletBalance {
  const btc = satoshis(total) / 1e8;
  return {
    btc, total: btc, usd: null,
    confirmed: confirmed === undefined ? null : satoshis(confirmed) / 1e8,
    unconfirmed: unconfirmed === undefined ? null : satoshis(unconfirmed, true) / 1e8,
  };
}

async function readBalance(wallet: string, address: string, network: Network,
                           allowExplorer: boolean, signal: AbortSignal): Promise<WalletBalance> {
  if (!validAddress(address, network)) {
    throw new BWAError(BWAErrorCode.NETWORK_MISMATCH, "Check the connected address and network.");
  }
  if (wallet.toLowerCase() === "unisat") {
    const provider = window.unisat;
    if (provider?.getNetwork) {
      const active = await provider.getNetwork();
      if (!matchesProviderNetwork(active, network)) {
        throw new BWAError(BWAErrorCode.NETWORK_MISMATCH, "Check the UniSat network.");
      }
    }
    const value = await provider.getBalance();
    return fromSats(value.total, value.confirmed, value.unconfirmed);
  }
  if (wallet.toLowerCase() === "leather" && window.LeatherProvider) {
    try {
      const { result } = await window.LeatherProvider.request("getBalance");
      const item = result?.find((entry: any) => entry.symbol === "BTC" || entry.currency === "BTC");
      if (item) return fromSats(satoshis(item.total ?? item.amount ?? item.balance));
    } catch {
      // Some Leather versions do not expose BTC balances.
    }
  }
  if (!allowExplorer) throw new BWAError(BWAErrorCode.UNSUPPORTED_OPERATION, "Explorer lookups disabled.");
  const chain = network === "testnet" ? "test3" : "main";
  const response = await fetch(`https://api.blockcypher.com/v1/btc/${chain}/addrs/${address}/balance`, { signal });
  if (!response.ok) throw new Error("Explorer unavailable");
  const data = await response.json();
  const confirmed = satoshis(data.balance);
  const unconfirmed = satoshis(data.unconfirmed_balance, true);
  return fromSats(confirmed + unconfirmed, confirmed, unconfirmed);
}

export const useWalletBalance = ({ allowExplorer = true } = {}): UseWalletBalanceReturn => {
  const account = useSelector((state: RootState) => state.general.walletDetails);
  const network = useSelector((state: RootState) => state.general.network);
  const btcPrice = useSelector((state: RootState) => state.bitcoinPrice.data?.averagePrice ?? null);
  const [snapshot, setSnapshot] = useState<{
    account: typeof account; network: Network; data: WalletBalance;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const active = useRef<AbortController | null>(null);

  const fetchBalance = useCallback(async () => {
    active.current?.abort();
    active.current = null;
    setError(null);
    setSnapshot(null);
    if (!account?.connected || !account.cardinal) {
      setIsLoading(false);
      return;
    }
    const request = new AbortController();
    active.current = request;
    setIsLoading(true);
    const timer = setTimeout(() => request.abort(), 15000);
    try {
      const data = await Promise.race([
        readBalance(account.wallet, account.cardinal, network, allowExplorer, request.signal),
        new Promise<never>((_, reject) => request.signal.addEventListener("abort",
          () => reject(new Error("Lookup interrupted")), { once: true })),
      ]);
      if (active.current === request) setSnapshot({ account, network, data });
    } catch (reason) {
      if (active.current === request) {
        setError(reason instanceof BWAError ? reason :
          new BWAError(BWAErrorCode.NETWORK_ERROR, "Balance unavailable. Try again."));
      }
    } finally {
      clearTimeout(timer);
      if (active.current === request) {
        active.current = null;
        setIsLoading(false);
      }
    }
  }, [account, network, allowExplorer]);

  useEffect(() => {
    void fetchBalance();
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [fetchBalance]);

  const convertToUSD = useCallback((amount: number) =>
    btcPrice === null ? null : amount * btcPrice, [btcPrice]);
  const formatBalance = useCallback((amount: number, decimals = 8) =>
    amount === 0 ? "0" : amount.toFixed(amount < 0.001 ? decimals : amount >= 1 ? 4 : 6), []);
  // Price refresh is managed centrally by useBitcoinPrice.
  const dispatch = useDispatch<AppDispatch>();
  const refreshPrice = useCallback(async () => { await dispatch(fetchBitcoinPrice()); }, [dispatch]);
  const current = snapshot && snapshot.account === account && snapshot.network === network
    ? snapshot.data : unavailable;
  const balance = { ...current, usd: current.btc === null ? null : convertToUSD(current.btc) };
  return { balance, btcPrice, isLoading, error, fetchBalance, refreshPrice, formatBalance, convertToUSD };
};
