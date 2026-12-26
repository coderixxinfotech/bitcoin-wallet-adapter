"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useWizzSign = void 0;
const useSignTx_1 = require("./useSignTx");
const useWizzSign = () => (0, useSignTx_1.useLegacySign)("wizz");
exports.useWizzSign = useWizzSign;
