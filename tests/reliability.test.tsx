import React from "react";
import { WalletsContext } from "@wallet-standard/react";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { address } from "bitcoinjs-lib";
import { Verifier } from "bip322-js";
import Wallet from "sats-connect-v2";
import { bwaStore as store } from "../src/stores";
import { setNetwork, setWalletDetails, setSignature } from "../src/stores/reducers/generalReducer";
import { PayButton, usePayBTC, useDisconnect, useWalletBalance, WalletProvider, useWalletConnect } from "../index";
import { readSession, saveSession, sessionMessage, validSession } from "../src/utils/session";

const testnet = address.toBech32(Buffer.alloc(20, 1), 0, "tb");
const mainnet = address.toBech32(Buffer.alloc(20, 2), 0, "bc");
const other = address.toBech32(Buffer.alloc(20, 3), 0, "tb");
const txid = "ab".repeat(32);
const details = { wallet: "Unisat", connected: true, ordinal: testnet, cardinal: testnet,
  ordinalPubkey: "", cardinalPubkey: "" };
const payment = { address: other, amount: 123 };
const wrapper = ({ children }: { children: React.ReactNode }) => <WalletProvider>{children}</WalletProvider>;
const sendBitcoin = jest.fn();
const browser = window as any;
const lookup = jest.fn();
const response = (balance: number, unconfirmed_balance = 0) => ({
  ok: true, json: async () => ({ balance, unconfirmed_balance }),
});

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  store.dispatch(setNetwork("testnet"));
  store.dispatch(setWalletDetails(details));
  browser.unisat = { sendBitcoin: sendBitcoin.mockResolvedValue(txid) };
  browser.fetch = lookup;
});
afterEach(() => {
  jest.restoreAllMocks();
  delete browser.unisat;
  delete browser.okxwallet;
  delete browser.LeatherProvider;
  delete browser.fetch;
});

it("returns the exact ID, stores it and permits the next payment", async () => {
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => { expect(await result.current.payBTC(payment)).toBe(txid); });
  expect(result.current).toMatchObject({ result: txid, loading: false, error: null });
  expect(sendBitcoin).toHaveBeenCalledWith(other, 123);
  await act(async () => { await result.current.payBTC(payment); });
  expect(sendBitcoin).toHaveBeenCalledTimes(2);
});

it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])("rejects %s sats", async amount => {
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => {
    await expect(result.current.payBTC({ ...payment, amount })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
  expect(sendBitcoin).not.toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
});

it("rejects wrong network, malformed recipient and a provider that changes network", async () => {
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => {
    for (const value of [mainnet, "tb1q-invalid", ""]) {
      await expect(result.current.payBTC({ ...payment, address: value })).rejects.toThrow();
    }
    await expect(result.current.payBTC({ ...payment, network: "mainnet" })).rejects.toThrow();
    browser.unisat.getNetwork = async () => "livenet";
    await expect(result.current.payBTC(payment)).rejects.toThrow();
    browser.unisat.getNetwork = async () => { store.dispatch(setWalletDetails(null)); return "testnet"; };
    await expect(result.current.payBTC(payment)).rejects.toThrow();
  });
  expect(sendBitcoin).not.toHaveBeenCalled();
});

it("blocks duplicate requests across two mounted hooks until settlement", async () => {
  let release!: (id: string) => void;
  sendBitcoin.mockReturnValueOnce(new Promise<string>(resolve => { release = resolve; }));
  const { result } = renderHook(() => [usePayBTC(), usePayBTC()], { wrapper });
  await act(async () => {
    const first = result.current[0].payBTC(payment);
    await expect(result.current[1].payBTC(payment)).rejects.toThrow(/pending/);
    release(txid);
    expect(await first).toBe(txid);
  });
  expect(sendBitcoin).toHaveBeenCalledTimes(1);
});

it("surfaces missing ID, rejection and disconnected state and always ends loading", async () => {
  const { result } = renderHook(usePayBTC, { wrapper });
  sendBitcoin.mockResolvedValueOnce(undefined).mockRejectedValueOnce({ code: 4001 });
  for (const message of [/history/, /declined/, /Connect/]) {
    await act(async () => { await expect(result.current.payBTC(payment)).rejects.toThrow(message); });
    expect(result.current.error?.message).toMatch(message);
    expect(result.current.loading).toBe(false);
    if (sendBitcoin.mock.calls.length === 2) act(() => { store.dispatch(setWalletDetails(null)); });
  }
  expect(sendBitcoin).toHaveBeenCalledTimes(2);
});

it("uses the selected OKX endpoint and handles unsupported providers", async () => {
  browser.okxwallet = { bitcoinTestnet: { sendBitcoin }, bitcoin: { sendBitcoin: jest.fn() } };
  store.dispatch(setWalletDetails({ ...details, wallet: "Okx" }));
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => {
    await result.current.payBTC(payment);
    store.dispatch(setWalletDetails({ ...details, wallet: "Phantom" }));
    await expect(result.current.payBTC(payment)).rejects.toMatchObject({ code: "UNSUPPORTED_OPERATION" });
  });
  expect(sendBitcoin).toHaveBeenCalledTimes(1);
  expect(browser.okxwallet.bitcoin.sendBitcoin).not.toHaveBeenCalled();
  expect(result.current.error).toBeTruthy();
});

it("uses the Leather result ID instead of the request ID", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Leather" }));
  const request = jest.fn().mockResolvedValue({ id: "request", result: { txid } });
  browser.LeatherProvider = { request };
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => { expect(await result.current.payBTC(payment)).toBe(txid); });
  expect(request).toHaveBeenCalledWith("sendTransfer", { network: "testnet", recipients: [{ address: other, amount: "123" }] });
});

it("supports the legacy button prop and blocks rapid clicks", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  (Wallet.request as jest.Mock).mockResolvedValue({ status: "success", result: { txid } });
  render(<PayButton amount={123} receipient={other} />, { wrapper });
  const button = screen.getByRole("button");
  fireEvent.click(button);
  fireEvent.click(button);
  expect((await screen.findByRole("status")).textContent).toContain(txid);
  expect(Wallet.request).toHaveBeenCalledTimes(1);
  expect(Wallet.request).toHaveBeenCalledWith("sendTransfer", { recipients: [payment] });
});

it("distinguishes testnet outage, empty account and pending spends", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  lookup.mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValueOnce(response(0))
    .mockResolvedValueOnce(response(100000000, -50000000));
  const { result } = renderHook(() => useWalletBalance(), { wrapper });
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(lookup.mock.calls[0][0]).toContain("/btc/test3/");
  expect(result.current.balance.btc).toBeNull();
  await act(async () => { await result.current.fetchBalance(); });
  expect(result.current.balance.btc).toBe(0);
  expect(result.current.error).toBeNull();
  await act(async () => { await result.current.fetchBalance(); });
  expect(result.current.balance.btc).toBe(0.5);
  act(() => { store.dispatch({ type: "bitcoinPrice/fetchPrice/fulfilled", payload: { averagePrice: 200 } }); });
  expect(result.current.balance.usd).toBe(100);
  expect(lookup).toHaveBeenCalledTimes(3);
});

it("can disable external address lookups", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const { result } = renderHook(() => useWalletBalance({ allowExplorer: false }), { wrapper });
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(lookup).not.toHaveBeenCalled();
});

it("ignores a delayed balance from a previous account and resets on disconnect", async () => {
  let finish!: (data: unknown) => void;
  lookup.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(response(100000000));
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const { result } = renderHook(() => useWalletBalance(), { wrapper });
  act(() => { store.dispatch(setWalletDetails({ ...details, wallet: "Xverse", cardinal: other })); });
  await waitFor(() => expect(result.current.balance.btc).toBe(1));
  await act(async () => { finish(response(0)); });
  expect(result.current.balance.btc).toBe(1);
  act(() => { store.dispatch(setWalletDetails(null)); });
  expect(result.current.balance.btc).toBeNull();
  expect(result.current.isLoading).toBe(false);
});

it("restores a verified legacy testnet session only after provider initialization", async () => {
  store.dispatch(setNetwork("mainnet"));
  store.dispatch(setWalletDetails(null));
  localStorage.setItem("wallet-detail", JSON.stringify(details));
  localStorage.setItem("wallet-message", sessionMessage(testnet, "testnet"));
  localStorage.setItem("wallet-signature", "fixture");
  jest.spyOn(Verifier, "verifySignature").mockReturnValue(true);
  const { result } = renderHook(useWalletConnect, {
    wrapper: ({ children }) => <WalletProvider customAuthOptions={{ network: "testnet" }}>{children}</WalletProvider>,
  });
  await waitFor(() => expect(result.current.isConnected).toBe(true));
  expect(localStorage.getItem("wallet-detail")).toBeNull();
  expect(readSession()?.details).toEqual(details);
  act(() => result.current.disconnect());
  expect(readSession()).toBeNull();
});

it("checks timestamp, origin, network and signature before restoring", () => {
  const message = sessionMessage(testnet, "testnet");
  const session = { details, message, signature: "fixture" };
  const check = jest.spyOn(Verifier, "verifySignature").mockReturnValue(false);
  expect(validSession(session, "testnet")).toBe(false);
  check.mockReturnValue(true);
  expect(validSession(session, "testnet")).toBe(true);
  expect(validSession(session, "mainnet")).toBe(false);
  expect(validSession({ ...session, message: message.replace(window.location.origin, "https://example.org") }, "testnet")).toBe(false);
  for (const issued of ["", "bad", new Date(Date.now()+60000).toISOString(), new Date(Date.now()-86400000).toISOString()]) {
    expect(validSession({ ...session, message: sessionMessage(testnet, "testnet", issued) }, "testnet")).toBe(false);
  }
});

it("clears only adapter data and disconnects even with blocked storage", () => {
  localStorage.setItem("wallet-preferences", "keep");
  saveSession({ details, message: "test", signature: "fixture" });
  const { result } = renderHook(useDisconnect, { wrapper });
  act(() => result.current());
  expect(readSession()).toBeNull();
  expect(localStorage.getItem("wallet-preferences")).toBe("keep");
  act(() => { store.dispatch(setWalletDetails(details)); store.dispatch(setSignature("test")); });
  jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("blocked"); });
  act(() => result.current());
  expect(store.getState().general).toMatchObject({ walletDetails: null, signature: "", lastWallet: "" });
});

it("selects mainnet only for a matching account and recipient", async () => {
  store.dispatch(setNetwork("mainnet"));
  store.dispatch(setWalletDetails({ ...details, ordinal: mainnet, cardinal: mainnet }));
  browser.unisat.getNetwork = async () => "livenet";
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => {
    await expect(result.current.payBTC(payment)).rejects.toThrow();
    expect(await result.current.payBTC({ address: mainnet, amount: 1000 })).toBe(txid);
  });
  expect(sendBitcoin).toHaveBeenCalledTimes(1);
});

it("handles both callbacks from the Magic Eden SDK", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "MagicEden" }));
  const provider = { sendBtcTransaction: jest.fn().mockResolvedValueOnce({ txid })
    .mockRejectedValueOnce(new Error("interrupted")) };
  const wallets = [{ name: "Magic Eden", features: { "sats-connect:": { provider } } }] as any;
  const { result } = renderHook(usePayBTC, {
    wrapper: ({ children }) => <WalletProvider>
      <WalletsContext.Provider value={{ wallets }}>{children}</WalletsContext.Provider>
    </WalletProvider>,
  });
  await act(async () => { expect(await result.current.payBTC(payment)).toBe(txid); });
  // sats-connect 1.x logs a provider failure before it signals onCancel.
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    await expect(result.current.payBTC(payment)).rejects.toMatchObject({ code: "USER_CANCELLED" });
  });
  expect(log).toHaveBeenCalledTimes(1);
  expect(result.current.loading).toBe(false);
  expect(result.current.error?.message).toMatch(/history/);
  expect(result.current.result).toBeNull();
});

it("does not override host scheduling or log private provider responses", async () => {
  const schedule = jest.fn();
  browser.setImmediate = schedule;
  const log = jest.spyOn(console, "log");
  const err = jest.spyOn(console, "error");
  sendBitcoin.mockRejectedValueOnce(new Error("private provider response"));
  const { result, unmount } = renderHook(usePayBTC, { wrapper });
  expect(browser.setImmediate).toBe(schedule);
  await act(async () => { await expect(result.current.payBTC(payment)).rejects.toThrow(/history/); });
  expect(result.current.error?.message).not.toMatch(/private/);
  expect(log).not.toHaveBeenCalled();
  expect(err).not.toHaveBeenCalled();
  unmount();
  expect(browser.setImmediate).toBe(schedule);
  delete browser.setImmediate;
});

it("clears wallet state and storage on a network change", () => {
  saveSession({ details, message: "test", signature: "fixture" });
  render(<div />, { wrapper });
  act(() => { store.dispatch(setNetwork("mainnet")); });
  expect(readSession()).toBeNull();
  expect(store.getState().general.walletDetails).toBeNull();
});

it("rejects an invalid balance and times out stalled requests", async () => {
  jest.useFakeTimers();
  try {
    browser.unisat.getBalance = jest.fn().mockResolvedValueOnce({ total: NaN }).mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useWalletBalance(), { wrapper });
    await act(async () => {});
    expect(result.current.error).toBeTruthy();
    await act(async () => {
      const request = result.current.fetchBalance();
      jest.advanceTimersByTime(15000);
      await request;
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.balance.btc).toBeNull();
    expect(result.current.error).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});
