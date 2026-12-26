"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = require("react");
const react_redux_1 = require("react-redux");
const generalReducer_1 = require("../stores/reducers/generalReducer");
const session_1 = require("../utils/session");
function useDisconnect() {
    const dispatch = (0, react_redux_1.useDispatch)();
    return (0, react_1.useCallback)(() => {
        (0, session_1.clearSession)();
        dispatch((0, generalReducer_1.setLastWallet)(""));
        dispatch((0, generalReducer_1.setWalletDetails)(null));
        dispatch((0, generalReducer_1.setSignature)(""));
    }, [dispatch]);
}
exports.default = useDisconnect;
