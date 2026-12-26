"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validSession = exports.readSession = exports.saveSession = exports.clearSession = exports.sessionMessage = void 0;
const bip322_js_1 = require("bip322-js");
const network_1 = require("./network");
const key = "bwa:session:v1";
const legacy = ["wallet-detail", "wallet-message", "wallet-signature", "lastWallet"];
function sessionMessage(address, network, issued = new Date().toISOString()) {
    return `Sign in to confirm wallet ownership for this session.\n\nAddress:\n${address}\nNetwork: ${network}\nOrigin: ${window.location.origin}\n\nThis does not grant spending permissions.\nIssued At: ${issued}`;
}
exports.sessionMessage = sessionMessage;
function clearSession() {
    try {
        localStorage.removeItem(key);
        for (const name of legacy)
            localStorage.removeItem(name);
    }
    catch (_a) {
        // Storage may be blocked. In-memory disconnect must still complete.
    }
}
exports.clearSession = clearSession;
function saveSession(session) {
    try {
        localStorage.setItem(key, JSON.stringify(session));
        for (const name of legacy)
            localStorage.removeItem(name);
    }
    catch (_a) {
        // A verified connection can still be used without persistence.
    }
}
exports.saveSession = saveSession;
function readSession() {
    try {
        const stored = localStorage.getItem(key);
        if (stored)
            return JSON.parse(stored);
        const details = localStorage.getItem("wallet-detail");
        const signature = localStorage.getItem("wallet-signature");
        const message = localStorage.getItem("wallet-message");
        return details && signature && message ? { details: JSON.parse(details), signature, message } : null;
    }
    catch (_a) {
        clearSession();
        return null;
    }
}
exports.readSession = readSession;
function validSession({ details, message, signature }, network) {
    try {
        if (!["Unisat", "Xverse", "Wizz", "Okx"].includes(details.wallet))
            return false;
        if (!details.connected || !details.wallet || typeof details.wallet !== "string" ||
            !(0, network_1.validAddress)(details.cardinal, network) || !(0, network_1.validAddress)(details.ordinal, network) ||
            typeof signature !== "string" || !signature)
            return false;
        const issued = message.split("Issued At: ").pop();
        const timestamp = Date.parse(issued);
        const age = Date.now() - timestamp;
        return Number.isFinite(age) && age >= 0 && age < 86400000 &&
            new Date(timestamp).toISOString() === issued &&
            message === sessionMessage(details.ordinal, network, issued) &&
            bip322_js_1.Verifier.verifySignature(details.ordinal, message, signature);
    }
    catch (_a) {
        return false;
    }
}
exports.validSession = validSession;
