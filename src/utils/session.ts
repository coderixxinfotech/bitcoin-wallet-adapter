import { Verifier } from "bip322-js";
import type { WalletDetails } from "../types";
import { Network, validAddress } from "./network";

const key = "bwa:session:v1";
const legacy = ["wallet-detail", "wallet-message", "wallet-signature", "lastWallet"];
type Session = { details: WalletDetails; message: string; signature: string };

export function sessionMessage(address: string, network: Network, issued = new Date().toISOString()) {
  return `Sign in to confirm wallet ownership for this session.\n\nAddress:\n${address}\nNetwork: ${network}\nOrigin: ${window.location.origin}\n\nThis does not grant spending permissions.\nIssued At: ${issued}`;
}

export function clearSession() {
  try {
    localStorage.removeItem(key);
    for (const name of legacy) localStorage.removeItem(name);
  } catch {
    // Storage may be blocked. In-memory disconnect must still complete.
  }
}

export function saveSession(session: Session) {
  try {
    localStorage.setItem(key, JSON.stringify(session));
    for (const name of legacy) localStorage.removeItem(name);
  } catch {
    // A verified connection can still be used without persistence.
  }
}

export function readSession(): Session | null {
  try {
    const stored = localStorage.getItem(key);
    if (stored) return JSON.parse(stored);
    const details = localStorage.getItem("wallet-detail");
    const signature = localStorage.getItem("wallet-signature");
    const message = localStorage.getItem("wallet-message");
    return details && signature && message ? { details: JSON.parse(details), signature, message } : null;
  } catch {
    clearSession();
    return null;
  }
}

export function validSession({ details, message, signature }: Session, network: Network) {
  try {
    if (!["Unisat", "Xverse", "Wizz", "Okx"].includes(details.wallet)) return false;
    if (!details.connected || !details.wallet || typeof details.wallet !== "string" ||
        !validAddress(details.cardinal, network) || !validAddress(details.ordinal, network) ||
        typeof signature !== "string" || !signature) return false;
    const issued = message.split("Issued At: ").pop()!;
    const timestamp = Date.parse(issued);
    const age = Date.now() - timestamp;
    return Number.isFinite(age) && age >= 0 && age < 86400000 &&
      new Date(timestamp).toISOString() === issued &&
      message === sessionMessage(details.ordinal, network, issued) &&
      Verifier.verifySignature(details.ordinal, message, signature);
  } catch {
    return false;
  }
}
