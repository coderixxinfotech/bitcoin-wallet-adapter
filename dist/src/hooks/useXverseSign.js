"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useXverseSign = void 0;
const useSignTx_1 = require("./useSignTx");
const useXverseSign = () => (0, useSignTx_1.useLegacySign)("xverse");
exports.useXverseSign = useXverseSign;
