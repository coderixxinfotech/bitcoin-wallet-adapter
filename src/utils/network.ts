import { address, networks } from "bitcoinjs-lib";
// What happens in this file:
// - Network helpers for mapping and validation
// - Infer network from Bitcoin address
// - Map library network to provider-specific formats

import { BitcoinNetworkType } from "sats-connect";

export type Network = "mainnet" | "testnet";

export const STORAGE_KEY_NETWORK = "bwa_network";

export function inferAddressNetwork(address?: string | null): Network | "unknown" {
  if (!address) return "unknown";
  const a = address.trim().toLowerCase();
  // Bech32
  if (a.startsWith("bc1")) return "mainnet";
  if (a.startsWith("tb1") || a.startsWith("bcrt1")) return "testnet"; // include regtest as testnet-like
  // Legacy P2PKH / P2SH
  if (a.startsWith("1") || a.startsWith("3")) return "mainnet";
  if (a.startsWith("m") || a.startsWith("n") || a.startsWith("2")) return "testnet";
  return "unknown";
}

export function validateAddressesMatchNetwork(addresses: Array<string | undefined>, expected: Network): boolean {
  return addresses.length > 0 && addresses.every(value => !!value && validAddress(value, expected));
}

export function toSatsConnectNetwork(n: Network): BitcoinNetworkType {
  return n === "testnet" ? BitcoinNetworkType.Testnet : BitcoinNetworkType.Mainnet;
}

export function toLeatherNetwork(n: Network): "mainnet" | "testnet" {
  return n;
}

export function getOkxProvider(win: any, n: Network, opts?: { fractal?: boolean }) {
  if (!win?.okxwallet) return null;
  if (opts?.fractal) return win.okxwallet.fractalBitcoin;
  return n === "testnet" ? win.okxwallet.bitcoinTestnet : win.okxwallet.bitcoin;
}

export function validAddress(value: string, network: Network): boolean {
  if (network !== "mainnet" && network !== "testnet") return false;
  if (typeof value !== "string" || !value || value.length > 90) return false;
  try {
    address.toOutputScript(value, network === "testnet" ? networks.testnet : networks.bitcoin);
    return true;
  } catch {
    return false;
  }
}

export function matchesProviderNetwork(active: string, selected: Network): boolean {
  return active === selected || (active === "livenet" && selected === "mainnet");
}
