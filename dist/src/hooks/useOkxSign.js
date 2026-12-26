"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useOkxSign = void 0;
const useSignTx_1 = require("./useSignTx");
const useOkxSign = () => (0, useSignTx_1.useLegacySign)("okx");
exports.useOkxSign = useOkxSign;
