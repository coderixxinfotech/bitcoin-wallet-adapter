"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = __importDefault(require("react"));
const CustomButton_1 = __importDefault(require("../CustomButton"));
const utils_1 = require("../../utils");
const fa_1 = require("react-icons/fa");
const usePayBTC_1 = require("../../hooks/usePayBTC");
function PayButton({ amount, recipient, receipient, buttonClassname }) {
    const { payBTC, loading, error, result } = (0, usePayBTC_1.usePayBTC)();
    return (react_1.default.createElement("div", null,
        react_1.default.createElement(CustomButton_1.default, { type: "button", icon: fa_1.FaBtc, text: `Pay ${(0, utils_1.convertSatToBtc)(amount)} BTC`, disabled: loading, "aria-busy": loading, onClick: () => {
                var _a;
                // Failures are rendered below and emitted by the shared payment hook.
                void payBTC({ address: (_a = recipient !== null && recipient !== void 0 ? recipient : receipient) !== null && _a !== void 0 ? _a : "", amount }).catch(() => { });
            }, className: buttonClassname }),
        error && react_1.default.createElement("span", { role: "alert" }, error.message),
        result && react_1.default.createElement("span", { role: "status", style: { overflowWrap: "anywhere" } },
            "Transaction ID ",
            result)));
}
exports.default = PayButton;
