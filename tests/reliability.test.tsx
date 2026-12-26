import React from "react";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { address, Psbt } from "bitcoinjs-lib";
import { Verifier } from "bip322-js";
import { bwaStore as store } from "../src/stores";
import { setNetwork, setWalletDetails, setSignature } from "../src/stores/reducers/generalReducer";
import { ConnectMultiButton, useUnisatSign, useXverseSign, useWalletAddress, useWalletSigning, useSignTx, useRunes, useOrdinals, PayButton, usePayBTC, useDisconnect, useWalletBalance, WalletProvider, useWalletConnect } from "../index";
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
  delete browser.XverseProviders;
  delete browser.wizz;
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
    await expect(result.current.payBTC(payment)).rejects.toMatchObject({ code: "UNSUPPORTED_WALLET" });
  });
  expect(sendBitcoin).toHaveBeenCalledTimes(1);
  expect(browser.okxwallet.bitcoin.sendBitcoin).not.toHaveBeenCalled();
  expect(result.current.error).toBeTruthy();
});

it("rejects retired wallets without opening the extension", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Leather" }));
  const request = jest.fn().mockResolvedValue({ id: "request", result: { txid } });
  browser.LeatherProvider = { request };
  const { result } = renderHook(usePayBTC, { wrapper });
  await act(async () => { await expect(result.current.payBTC(payment)).rejects.toMatchObject({code:"UNSUPPORTED_WALLET"}); });
  expect(request).not.toHaveBeenCalled();

});

it("supports the legacy button prop and blocks rapid clicks", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const request = jest.fn().mockResolvedValue({ result: { txid } });
  browser.XverseProviders = { BitcoinProvider: { request } };
  render(<PayButton amount={123} receipient={other} />, { wrapper });
  const button = screen.getByRole("button");
  fireEvent.click(button);
  fireEvent.click(button);
  expect((await screen.findByRole("status")).textContent).toContain(txid);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith("sendTransfer", { recipients: [payment] });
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

const inscriptionId = txid + "i0";
const transfer = { address: other, inscriptionId };
const psbt = new Psbt()
  .addInput({ hash: txid, index: 0 })
  .addInput({ hash: txid, index: 1 })
  .addOutput({ script: Buffer.from([0x51]), value: 1000 });
const input = { address: testnet, publickey: "", index: [0, 1], sighash: 131 };
const sell = { network: "testnet", action: "sell", psbt: psbt.toBase64(), inputs: [input] } as const;

it.each(["Unisat", "Wizz", "Okx", "Xverse"])("connects %s and preserves the legacy address shape", async wallet => {
  store.dispatch(setWalletDetails(null));
  jest.spyOn(Verifier, "verifySignature").mockReturnValue(true);
  const native = {
    requestAccounts: jest.fn().mockResolvedValue([testnet]),
    getNetwork: jest.fn().mockResolvedValue("testnet"),
    signMessage: jest.fn().mockResolvedValue("verified"),
  };
  const request = jest.fn().mockResolvedValueOnce({ result: { addresses: [
    { purpose: "payment", address: other }, { purpose: "ordinals", address: testnet }
  ] } }).mockResolvedValueOnce({ result: { signature: "verified" } });
  browser.XverseProviders = { BitcoinProvider: { request } };
  browser.unisat = browser.wizz = native;
  browser.okxwallet = { bitcoinTestnet: native };
  const { result } = renderHook(() => ({ ...useWalletConnect(), account: useWalletAddress() }), { wrapper });
  await act(async () => result.current.connect(wallet.toUpperCase()));
  expect(result.current.account).toMatchObject({ wallet, ordinal_address: testnet,
    cardinal_address: wallet === "Xverse" ? other : testnet });
  expect(result.current.signature).toEqual("verified");
  expect(readSession()?.details.wallet).toBe(wallet);
  if (wallet === "Xverse") expect(native.signMessage).not.toHaveBeenCalled();
  else expect(native.signMessage).toHaveBeenCalledWith(expect.any(String), "bip322-simple");
});

it("does not store a rejected connection or restore a retired wallet", async () => {
  store.dispatch(setWalletDetails(null));
  saveSession({ details: { ...details, wallet: "Leather" }, message: sessionMessage(testnet,"testnet"), signature: "old" });
  jest.spyOn(Verifier, "verifySignature").mockReturnValue(false);
  browser.wizz = { requestAccounts: async () => [testnet], signMessage: async () => "invalid" };
  const { result } = renderHook(useWalletConnect, { wrapper });
  await act(async () => {
    await expect(result.current.connect("wizz")).rejects.toMatchObject({ code: "SIGNATURE_VERIFICATION_FAILED" });
  });
  expect(result.current.currentWallet).toBeNull();
  expect(readSession()).toBeNull();
});

it("filters the picker by provider name and capability", () => {
  store.dispatch(setWalletDetails(null));
  const basic = { requestAccounts: jest.fn(), signMessage: jest.fn() };
  browser.wizz = basic;
  browser.unisat = { ...basic, sendRunes: jest.fn() };
  browser.XverseProviders = { BitcoinProvider: { request: jest.fn() } };
  render(<ConnectMultiButton supportedWallets={["UniSat", "wizz"]} requiredCapabilities={["sendRune"]} />, { wrapper });
  fireEvent.click(screen.getByText(/Connect Wallet/i));
  expect(screen.getByRole("button", { name: "UniSat" })).toBeTruthy();
  expect(screen.queryByText("Xverse")).toBeNull();
  expect(screen.queryByText("Wizz")).toBeNull();
  expect(basic.requestAccounts).not.toHaveBeenCalled();
});

it.each(["Unisat", "Wizz", "Okx"])("signs every requested %s input without broadcasting", async wallet => {
  store.dispatch(setWalletDetails({ ...details, wallet }));
  const signPsbt = jest.fn().mockResolvedValue(psbt.toHex());
  const pushPsbt = jest.fn();
  browser.unisat = browser.wizz = { signPsbt, pushPsbt };
  browser.okxwallet = { bitcoinTestnet: browser.unisat };
  const { result } = renderHook(useSignTx, { wrapper });
  await act(async () => result.current.signTx({ ...sell, inputs: [input] }));
  expect(signPsbt).toHaveBeenCalledWith(psbt.toHex(), { autoFinalized: false,
    toSignInputs: [0,1].map(index => ({ index, address: testnet, sighashTypes: [131] })) });
  expect(pushPsbt).not.toHaveBeenCalled();
  expect(result.current.result).toEqual(psbt.toBase64());
});

it("groups Xverse signing indexes and refuses to drop a custom sighash", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const request = jest.fn().mockResolvedValue({ result: { psbt: psbt.toBase64() } });
  browser.XverseProviders = { BitcoinProvider: { request } };
  const { result } = renderHook(useSignTx, { wrapper });
  await act(async () => result.current.signTx({ ...sell, action: "buy", inputs: [0,1].map(i => ({ ...input, index: [i] })) }));
  expect(request).toHaveBeenCalledWith("signPsbt", { psbt: psbt.toBase64(), signInputs: { [testnet]: [0,1] }, broadcast: false });
  await act(async () => result.current.signTx({ ...sell, inputs: [input] }));
  expect(result.current.error).toMatchObject({ code: "UNSUPPORTED_OPERATION" });
  expect(request).toHaveBeenCalledTimes(1);
});

it("blocks invalid input indexes and altered transactions before broadcast", async () => {
  const pushPsbt = jest.fn();
  const signPsbt = jest.fn().mockResolvedValue(psbt.clone().setLocktime(2).toHex());
  browser.unisat = { pushPsbt, signPsbt };
  const { result } = renderHook(useWalletSigning, { wrapper });
  await act(async () => {
    for (const index of [[0,0],[2],[-1],[]]) {
      await expect(result.current.signPSBT(psbt.toHex(), { inputs: [{ ...input, index }] })).rejects.toThrow();
    }
    expect(signPsbt).not.toHaveBeenCalled();
    await expect(result.current.signPSBT(psbt.toHex(), { broadcast: true })).rejects.toThrow(/different/);
  });
  expect(pushPsbt).not.toHaveBeenCalled();
});

it("routes UniSat inscription and Rune transfers without rounding or a BTC fallback", async () => {
  const sendRunes = jest.fn().mockResolvedValue(txid);
  const sendInscription = jest.fn().mockResolvedValue(txid);
  browser.unisat = { sendBitcoin, sendRunes, sendInscription };
  const { result } = renderHook(() => ({ ...useRunes(), ...useOrdinals() }), { wrapper });
  const amount = "9007199254740993";
  await act(async () => {
    expect(await result.current.sendInscription(transfer)).toBe(txid);
    expect(await result.current.sendRune({ address: other, amount, runeId: "840000:1" })).toBe(txid);
    await expect(result.current.sendRune({ address: other, amount: "1e10", runeId: "840000:1" })).rejects.toThrow();
  });
  expect(sendRunes).toHaveBeenCalledWith(other, "840000:1", amount);
  expect(sendRunes).toHaveBeenCalledTimes(1);
  expect(sendInscription).toHaveBeenCalledWith(other, inscriptionId);
  expect(sendBitcoin).not.toHaveBeenCalled();
});

it("reads Wizz inscriptions and native BTC without enabling undocumented transfers", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Wizz" }));
  const inventory = { total: 1, list: [{ inscriptionId }] };
  browser.wizz = { getInscriptions: async () => inventory, getBalance: async () => ({ total: 1000 }), sendBitcoin };
  const { result } = renderHook(() => ({ ...useWalletBalance(), ...useOrdinals(), ...useRunes() }), { wrapper });
  await waitFor(() => expect(result.current.balance.btc).toBe(0.00001));
  await act(async () => {
    expect(await result.current.getInscriptions()).toEqual(inventory);
    await expect(result.current.sendInscription(transfer)).rejects.toMatchObject({ code: "UNSUPPORTED_OPERATION" });
    await expect(result.current.sendRune({ address: other, runeName: "TEST", amount: "1" })).rejects.toThrow();
  });
  expect(sendBitcoin).not.toHaveBeenCalled();
  expect(lookup).not.toHaveBeenCalled();
});

it("normalizes Xverse inventories and passes exact Rune amounts", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const balances = [{ runeName: "TEST", amount: "120", divisibility: 2 }];
  const request = jest.fn().mockResolvedValueOnce({ result: { balances } })
    .mockResolvedValueOnce({ result: { total: 1, inscriptions: [{ inscriptionId }] } })
    .mockResolvedValueOnce({ result: { txid } }).mockResolvedValueOnce({ error: { code: -32601 } });
  browser.XverseProviders = { BitcoinProvider: { request } };
  const { result } = renderHook(() => ({ ...useRunes(), ...useOrdinals() }), { wrapper });
  const recipient = { address: other, runeName: "TEST", amount: "1" };
  await act(async () => {
    expect(await result.current.getRuneBalances()).toEqual(balances);
    expect(await result.current.getInscriptions()).toEqual({ total: 1, list: [{ inscriptionId }] });
    expect(await result.current.sendRune(recipient)).toBe(txid);
    await expect(result.current.sendInscription(transfer)).rejects.toMatchObject({ code: "UNSUPPORTED_OPERATION" });
  });
  expect(request).toHaveBeenCalledWith("runes_transfer", { recipients: [recipient] });
  expect(request).toHaveBeenCalledWith("ord_sendInscriptions", { transfers: [transfer] });
  expect(request).toHaveBeenCalledTimes(4);
});

it("disconnects on account change and cleans up all provider listeners", () => {
  const on = jest.fn(), removeListener = jest.fn();
  browser.unisat = { on, removeListener };
  const { result } = renderHook(useWalletAddress, { wrapper });
  act(() => on.mock.calls.find(([name]) => name === "accountsChanged")[1]([]));
  expect(result.current).toBeNull();
  expect(removeListener.mock.calls).toEqual(on.mock.calls);
});

it("preserves Xverse sell flags through the legacy provider and never broadcasts", async () => {
  store.dispatch(setWalletDetails({ ...details, wallet: "Xverse" }));
  const signTransaction = jest.fn().mockResolvedValue({ psbtBase64: psbt.toBase64() });
  browser.XverseProviders = { BitcoinProvider: { signTransaction } };
  const { result } = renderHook(useSignTx, { wrapper });
  await act(async () => result.current.signTx({ ...sell, inputs: [input] }));
  expect(result.current.result).toBe(psbt.toBase64());
  const token = signTransaction.mock.calls[0][0];
  const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString());
  expect(payload).toMatchObject({ broadcast: false, inputsToSign: [
    { address: testnet, signingIndexes: [0,1], sigHash: 131 },
  ] });
});

it("ignores a pending connection after disconnect", async () => {
  store.dispatch(setWalletDetails(null));
  let release!: (accounts: string[]) => void;
  const accounts = new Promise<string[]>(resolve => { release = resolve; });
  const signMessage = jest.fn();
  browser.wizz = { requestAccounts: () => accounts, signMessage };
  const { result } = renderHook(useWalletConnect, { wrapper });
  await act(async () => {
    const connecting = result.current.connect("wizz");
    result.current.disconnect();
    release([testnet]);
    await expect(connecting).rejects.toMatchObject({ code: "USER_CANCELLED" });
  });
  expect(signMessage).not.toHaveBeenCalled();
  expect(readSession()).toBeNull();
});

it("routes OKX object accounts and inscription transfers through the selected network", async () => {
  store.dispatch(setWalletDetails(null));
  jest.spyOn(Verifier, "verifySignature").mockReturnValue(true);
  const sendInscription = jest.fn().mockResolvedValue(txid);
  browser.okxwallet = { bitcoinTestnet: {
    requestAccounts: async () => [{ address: testnet, publicKey: "test-key" }],
    signMessage: async () => "verified", sendInscription,
  } };
  const { result } = renderHook(() => ({ ...useWalletConnect(), ...useOrdinals() }), { wrapper });
  await act(async () => result.current.connect("OKX"));
  expect(result.current.currentWallet?.ordinalPubkey).toBe("test-key");
  await act(async () => { expect(await result.current.sendInscription(transfer)).toBe(txid); });
  expect(sendInscription).toHaveBeenCalledWith(other, inscriptionId);
});

it("keeps standalone legacy signing hooks usable without a Redux provider", async () => {
  browser.unisat = { signPsbt: jest.fn().mockResolvedValue(psbt.toHex()) };
  browser.XverseProviders = { BitcoinProvider: { request: async () => ({ result: { psbt: psbt.toBase64() } }) } };
  const { result } = renderHook(() => ({ unisat: useUnisatSign(), xverse: useXverseSign() }));
  await act(async () => {
    await result.current.unisat.sign({ ...sell, inputs: [input], psbt: psbt.toHex() });
    await result.current.xverse.sign({ ...sell, action: "buy", inputs: [input] });
  });
  expect(result.current.unisat.result).toBe(psbt.toBase64());
  expect(result.current.xverse.result).toBe(psbt.toBase64());
});
