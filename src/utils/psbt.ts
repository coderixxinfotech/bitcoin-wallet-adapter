import { Psbt } from "bitcoinjs-lib";
import { signTransaction } from "sats-connect";
import type { CommonSignOptions } from "../types";
import { BWAError, BWAErrorCode as Code } from "./errorHandler";
import { toSatsConnectNetwork, validAddress } from "./network";
import { checkNetwork, providerFor, WalletId, xverse } from "./providers";

export function parsePsbt(value: string, encoding: "hex" | "base64") {
  try {
    if (encoding === "hex" && !/^(?:[0-9a-f]{2})+$/i.test(value)) throw new Error();
    if (encoding === "base64" && btoa(atob(value)) !== value) throw new Error();
    return encoding === "hex" ? Psbt.fromHex(value) : Psbt.fromBase64(value);
  } catch {
    throw new BWAError(Code.PSBT_INVALID, "Invalid " + encoding + " PSBT.");
  }
}

type Request = Omit<CommonSignOptions, "inputs" | "psbt"> & {
  inputs?: CommonSignOptions["inputs"];
  psbt: Psbt;
  broadcast?: boolean;
};

export async function signPsbt(id: WalletId, request: Request, assertCurrent: () => void) {
  const { psbt, network, fractal, action, inputs, broadcast } = request;
  const provider = providerFor(id, network, fractal);
  if (broadcast && (id === "xverse" || typeof provider.pushPsbt !== "function")) {
    throw new BWAError(Code.UNSUPPORTED_OPERATION, "Broadcast unavailable.");
  }
  if (!["sell","buy","dummy","other"].includes(action) ||
      ((inputs !== undefined || id === "xverse") && !inputs?.length)) {
    throw new BWAError(Code.VALIDATION_ERROR, "Specify an action and signing inputs.");
  }
  const seen = new Set<number>();
  const signInputs: Record<string, number[]> = {};
  const toSignInputs = inputs?.flatMap(({ address, index, sighash }) => {
    if (!validAddress(address, network) || !Array.isArray(index) || !index.length ||
        (action === "sell" && (!Number.isInteger(sighash) || sighash < 0 || sighash > 255))) {
      throw new BWAError(Code.VALIDATION_ERROR, "Invalid signing input.");
    }
    return index.map(i => {
      if (!Number.isInteger(i) || i < 0 || i >= psbt.inputCount || seen.has(i)) {
        throw new BWAError(Code.VALIDATION_ERROR, "Duplicate or invalid input index.");
      }
      seen.add(i);
      (signInputs[address] ??= []).push(i);
      return { index: i, address, ...(action === "sell" && { sighashTypes: [sighash] }) };
    });
  });
  const legacyInputs = inputs?.map(({ address, index, sighash }) =>
    ({ address, signingIndexes: [...index], sigHash: sighash }));
  const check = () => {
    assertCurrent();
    if (providerFor(id, network, fractal) !== provider) throw new BWAError(Code.USER_CANCELLED, "Provider changed.");
  };
  await checkNetwork(provider, network, fractal);
  check();
  let signed: Psbt;
  if (id === "xverse") {
    // The modern address map cannot carry the legacy per-input sighash.
    if (action === "sell" && legacyInputs) {
      if (typeof provider.signTransaction !== "function") throw new BWAError(Code.UNSUPPORTED_OPERATION, "Custom sighash unavailable.");
      const result = await new Promise<string>((resolve, reject) => {
        signTransaction({
          getProvider: async () => provider,
          payload: { network: { type: toSatsConnectNetwork(network) }, message: "Sign sell transaction",
            psbtBase64: psbt.toBase64(), broadcast: false, inputsToSign: legacyInputs },
          onFinish: response => resolve(response.psbtBase64),
          onCancel: () => reject(new BWAError(Code.USER_CANCELLED, "Signing cancelled.")),
        }).catch(reject);
      });
      signed = parsePsbt(result, "base64");
    } else {
      const result = await xverse(provider, "signPsbt", { psbt: psbt.toBase64(), signInputs, broadcast: false });
      signed = parsePsbt(result.psbt, "base64");
    }
  } else {
    if (typeof provider.signPsbt !== "function") throw new BWAError(Code.UNSUPPORTED_OPERATION, "PSBT signing unavailable.");
    const result = toSignInputs ? await provider.signPsbt(psbt.toHex(), { autoFinalized: !!broadcast, toSignInputs })
      : await provider.signPsbt(psbt.toHex());
    signed = parsePsbt(result, "hex");
  }
  check();
  if (!signed.data.globalMap.unsignedTx.toBuffer().equals(psbt.data.globalMap.unsignedTx.toBuffer())) {
    throw new BWAError(Code.PSBT_INVALID, "Wallet returned a different transaction.");
  }
  if (!broadcast) return signed.toHex();
  await checkNetwork(provider, network, fractal);
  check();
  const txid = await provider.pushPsbt(signed.toHex());
  if (typeof txid !== "string" || !/^[a-f0-9]{64}$/i.test(txid)) {
    throw new BWAError(Code.TRANSACTION_BROADCASTING_FAILED, "Check wallet history before retrying.");
  }
  return txid;
}
