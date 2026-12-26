"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useUnisatSign = void 0;
const useSignTx_1 = require("./useSignTx");
const useUnisatSign = () => (0, useSignTx_1.useLegacySign)("unisat");
exports.useUnisatSign = useUnisatSign;
