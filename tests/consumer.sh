#!/usr/bin/env bash
# Run after building. Only install into a throwaway consumer outside the project.
set -euo pipefail
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
npm pack --ignore-scripts --silent --pack-destination "$scratch"
cd "$scratch"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit --no-fund ./bitcoin-wallet-adapter-*.tgz "react@${REACT_MAJOR:-18}" "react-dom@${REACT_MAJOR:-18}" "@types/react@${REACT_MAJOR:-18}" typescript@5
cat > consumer.ts <<'TS'
import { usePayBTC, useWalletBalance, useWalletAddress, useSignTx, useOrdinals, useRunes, useLeatherSign, ConnectMultiButton } from "bitcoin-wallet-adapter";
function useExample() {
  const { payBTC } = usePayBTC();
  const { balance } = useWalletBalance({ allowExplorer: false });
  return {
    balance, ConnectMultiButton, address: useWalletAddress(), sign: useSignTx().signTx,
    legacy: useLeatherSign(), ordinals: useOrdinals(), runes: useRunes(),
    pay: (address: string, amount: number): Promise<string> => payBTC({ address, amount })
  };
}
TS
./node_modules/.bin/tsc --module nodenext --strict --skipLibCheck --noEmit consumer.ts
node <<'JS'
const assert = require("node:assert/strict");
assert.ok(require("node:fs").statSync(require.resolve("bitcoin-wallet-adapter/styles.css")).size);
require.extensions[".css"] = () => {};
const React = require("react");
const { renderToString } = require("react-dom/server");
const { WalletProvider, usePayBTC } = require("bitcoin-wallet-adapter");
function Consumer() {
  const payment = usePayBTC();
  return React.createElement("span", null, payment.loading ? "busy" : "ready");
}
assert.match(renderToString(React.createElement(WalletProvider, {}, React.createElement(Consumer))), /ready/);
JS
