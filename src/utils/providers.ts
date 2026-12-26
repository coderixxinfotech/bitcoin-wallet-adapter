import { Verifier } from "bip322-js";
import type { Account, IAvailableWallet, WalletDetails } from "../types";
import { BWAError, BWAErrorCode as Code } from "./errorHandler";
import { getOkxProvider, matchesProviderNetwork, Network, validAddress } from "./network";

export const walletNames = { unisat: "Unisat", xverse: "Xverse", okx: "Okx", wizz: "Wizz" } as const;
export type WalletId = keyof typeof walletNames;
export type WalletCapability = "signMessage" | "signPsbt" | "sendBitcoin" |
  "ordinals" | "sendInscription" | "runes" | "sendRune" | "getRuneBalances";

export function walletId(name: string): WalletId {
  const id = name?.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(walletNames, id)) {
    throw new BWAError(Code.UNSUPPORTED_WALLET, "Choose UniSat, Xverse, OKX or Wizz.");
  }
  return id as WalletId;
}

// A single boundary for extension-injected objects. Never select a different
// wallet when the requested provider or a specific operation is missing.
export function injected(id: WalletId, network: Network, fractal = false) {
  if (typeof window === "undefined") return;
  const w = window as Window & {
    XverseProviders?: { BitcoinProvider?: any }; BitcoinProvider?: any;
    unisat?: any; wizz?: any;
  };
  if (fractal && (network !== "mainnet" || !["okx","unisat"].includes(id))) return;
  switch (id) {
    case "okx": return getOkxProvider(w, network, { fractal });
    case "xverse": return w.XverseProviders?.BitcoinProvider ??
      (w.BitcoinProvider?.isXverse ? w.BitcoinProvider : undefined);
    case "unisat": return w.unisat;
    case "wizz": return w.wizz;
  }
}

export function providerFor(id: WalletId, network: Network, fractal = false) {
  const provider = injected(id, network, fractal);
  if (!provider) throw new BWAError(Code.WALLET_NOT_FOUND, "Wallet unavailable on this network.");
  return provider;
}

export function capabilities(id: WalletId, provider: any): WalletCapability[] {
  if (!provider) return [];
  if (id === "xverse") return typeof provider.request === "function"
    ? ["signMessage","signPsbt","sendBitcoin","ordinals","sendInscription","runes","sendRune","getRuneBalances"] : [];
  const supported: WalletCapability[] = [];
  for (const name of ["signMessage","signPsbt","sendBitcoin"] as const) {
    if (typeof provider[name] === "function") supported.push(name);
  }
  if (typeof provider.getInscriptions === "function") supported.push("ordinals");
  if ((id === "unisat" || id === "okx") && typeof provider.sendInscription === "function") {
    supported.push("sendInscription");
  }
  if (id === "unisat" && typeof provider.sendRunes === "function") supported.push("runes","sendRune");
  return supported;
}

export function discover(network: Network, fractal = false): IAvailableWallet[] {
  const list: IAvailableWallet[] = [];
  for (const id of Object.keys(walletNames) as WalletId[]) {
    const provider = injected(id, network, fractal);
    const methods = capabilities(id, provider).filter(method =>
      !fractal || method === "signMessage" || method === "signPsbt" || method === "sendBitcoin");
    if (!methods.includes("signMessage") || (id !== "xverse" && typeof provider.requestAccounts !== "function")) continue;
    list.push({
      connector: id, label: id === "okx" ? "OKX" : id === "unisat" ? "UniSat" : walletNames[id],
      installed: true, capabilities: methods,
      logo: id === "wizz" ? "" : `https://raw.githubusercontent.com/coderixxinfotech/bitcoin-wallet-adapter/main/src/assets/btc-${id}-logo.png`,
    });
  }
  return list;
}

export async function xverse(provider: any, method: string, params: unknown) {
  if (typeof provider.request !== "function") throw new BWAError(Code.UNSUPPORTED_OPERATION, "Xverse RPC unavailable.");
  const response = await provider.request(method, params);
  if (response?.error?.code === -32601) throw new BWAError(Code.UNSUPPORTED_OPERATION, "This Xverse version lacks the requested method.");
  if (response?.error?.code === -32000) throw new BWAError(Code.USER_REJECTED, "Wallet request declined.");
  if (response?.error || response?.result == null) throw new Error("No wallet result.");
  return response.result;
}

export async function checkNetwork(provider: any, network: Network, fractal = false) {
  if (typeof provider.getChain === "function") {
    const chain = (await provider.getChain())?.enum;
    if (chain && !(fractal ? chain === "FRACTAL_BITCOIN_MAINNET" :
        network === "mainnet" ? chain === "BITCOIN_MAINNET" : /^BITCOIN_TESTNET(3|4)?$/.test(chain))) {
      throw new BWAError(Code.NETWORK_MISMATCH, "Switch your wallet to the selected chain.");
    }
  }
  if (typeof provider.getNetwork === "function" &&
      !matchesProviderNetwork(await provider.getNetwork(), network)) {
    throw new BWAError(Code.NETWORK_MISMATCH, "Switch your wallet to the selected network.");
  }
}

export async function requestDetails(id: WalletId, provider: any, network: Network, fractal = false): Promise<WalletDetails> {
  let cardinal: string, ordinal: string, cardinalPubkey: string, ordinalPubkey: string;
  if (id === "xverse") {
    const { addresses } = await xverse(provider, "getAddresses", {
      purposes: ["ordinals","payment"], message: "Connect your Bitcoin wallet",
    });
    const payment = addresses.find((a: Account) => a.purpose === "payment");
    const ord = addresses.find((a: Account) => a.purpose === "ordinals");
    cardinal = payment?.address;
    ordinal = ord?.address;
    cardinalPubkey = payment?.publicKey ?? "";
    ordinalPubkey = ord?.publicKey ?? "";
  } else {
    const [account] = await provider.requestAccounts();
    cardinal = ordinal = typeof account === "string" ? account : account?.address;
    cardinalPubkey = ordinalPubkey = account?.publicKey ?? await provider.getPublicKey?.() ?? "";
  }
  if (!validAddress(cardinal, network) || !validAddress(ordinal, network)) {
    throw new BWAError(Code.NETWORK_MISMATCH, "Check your wallet addresses and selected network.");
  }
  await checkNetwork(provider, network, fractal);
  return { wallet: walletNames[id], connected: true, cardinal, ordinal, cardinalPubkey, ordinalPubkey,
    ...(fractal && { fractal: true }) };
}

export async function signText(id: WalletId, provider: any, address: string, message: string, network: Network) {
  if (!message || !validAddress(address, network)) throw new BWAError(Code.VALIDATION_ERROR, "Check message and signing address.");
  const signature = id === "xverse"
    ? (await xverse(provider, "signMessage", { address, message })).signature
    : await provider.signMessage(message, /^(bc1|tb1)/i.test(address) ? "bip322-simple" : "ecdsa");
  if (typeof signature !== "string" || !Verifier.verifySignature(address, message, signature)) {
    throw new BWAError(Code.SIGNATURE_VERIFICATION_FAILED, "Wallet signature could not be verified.");
  }
  return signature;
}

export function failure(reason: unknown, code: Code, message: string) {
  if (reason instanceof BWAError) return reason;
  if ((reason as {code?:number})?.code === 4001) return new BWAError(Code.USER_REJECTED, "Wallet request declined.");
  return new BWAError(code, message);
}
