"use strict";
"use client";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// What happens in this file:
// - UI for connecting to multiple Bitcoin wallets and capturing a connection signature
// - Uses Redux store for network; no `network` prop is accepted or used
// - Emits `onSignatureCapture` with signature, message, address, wallet, and redux network
const session_1 = require("../../utils/session");
const react_1 = __importStar(require("react"));
// Connections are delegated to the headless useWalletConnect hook
//reducer
const react_redux_1 = require("react-redux");
const WalletButton_1 = __importDefault(require("./WalletButton"));
const WalletModal_1 = __importDefault(require("./WalletModal"));
const providers_1 = require("../../utils/providers");
const hooks_1 = require("../../hooks");
function ConnectMultiWallet({ buttonClassname, modalContainerClass, modalContentClass, closeButtonClass, headingClass, walletItemClass, walletImageClass, walletLabelClass, InnerMenu, icon, iconClass, balance, connectionMessage, fractal, supportedWallets, requiredCapabilities, onSignatureCapture, }) {
    // Keep the latest onSignatureCapture without causing effect re-runs
    const onSignatureCaptureRef = (0, react_1.useRef)(onSignatureCapture);
    (0, react_1.useEffect)(() => {
        onSignatureCaptureRef.current = onSignatureCapture;
    }, [onSignatureCapture]);
    // Signature is handled in the hook; this component does not sign directly
    const { connect, disconnect: disconnectFunc, signature, isLoading, error } = (0, hooks_1.useWalletConnect)();
    const walletDetails = (0, react_redux_1.useSelector)((state) => state.general.walletDetails);
    const redux_network = (0, react_redux_1.useSelector)((state) => state.general.network);
    const lastWallet = (0, react_redux_1.useSelector)((state) => state.general.lastWallet);
    const [open, setOpen] = (0, react_1.useState)(false);
    const [attempted, setAttempted] = (0, react_1.useState)(false);
    const handleOpen = () => { setAttempted(false); setOpen(true); };
    const handleClose = () => setOpen(false);
    const wallets = open ? (0, providers_1.discover)(redux_network, fractal).filter(item => (!(supportedWallets === null || supportedWallets === void 0 ? void 0 : supportedWallets.length) || supportedWallets.some(name => name.toLowerCase() === item.connector)) &&
        (!requiredCapabilities || requiredCapabilities.every(cap => { var _a; return (_a = item.capabilities) === null || _a === void 0 ? void 0 : _a.includes(cap); }))) : [];
    const choose = (id) => __awaiter(this, void 0, void 0, function* () {
        setAttempted(true);
        try {
            yield connect(id, { fractal });
            handleClose();
        }
        catch (_a) {
            // The hook exposes the error for the modal and host subscribers.
        }
    });
    const [anchorEl, setAnchorEl] = react_1.default.useState(null);
    const menuOpen = Boolean(anchorEl);
    const handleMenuOpen = (event) => {
        // console.log("opening menu...");
        setAnchorEl(event.currentTarget);
    };
    const handleMenuClose = () => {
        setAnchorEl(null);
    };
    //disconnect
    const disconnect = (0, react_1.useCallback)(() => {
        disconnectFunc();
        handleMenuClose();
    }, [disconnectFunc]);
    (0, react_1.useEffect)(() => {
        if (!onSignatureCaptureRef.current)
            return;
        if (!signature || !(walletDetails === null || walletDetails === void 0 ? void 0 : walletDetails.ordinal))
            return;
        const session = (0, session_1.readSession)();
        if (!session || session.signature !== signature || session.details.ordinal !== walletDetails.ordinal)
            return;
        const msg = session.message;
        onSignatureCaptureRef.current({
            signature,
            message: msg,
            address: walletDetails.ordinal,
            wallet: walletDetails.wallet || '',
            network: redux_network.toLowerCase(),
        });
    }, [signature, walletDetails === null || walletDetails === void 0 ? void 0 : walletDetails.ordinal, walletDetails === null || walletDetails === void 0 ? void 0 : walletDetails.wallet, redux_network]);
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement("div", null,
            react_1.default.createElement(WalletButton_1.default, { wallets: wallets, lastWallet: lastWallet, walletDetails: walletDetails, handleMenuOpen: handleMenuOpen, handleMenuClose: handleMenuClose, handleOpen: handleOpen, handleClose: handleClose, anchorEl: anchorEl, disconnect: disconnect, menuOpen: menuOpen, classname: buttonClassname, InnerMenu: InnerMenu, balance: balance, fractal: fractal }),
            react_1.default.createElement(WalletModal_1.default, { open: open, handleClose: handleClose, wallets: wallets, choose: choose, pending: isLoading, problem: attempted ? error === null || error === void 0 ? void 0 : error.message : undefined, modalContainerClass: modalContainerClass, modalContentClass: modalContentClass, closeButtonClass: closeButtonClass, headingClass: headingClass, walletItemClass: walletItemClass, walletImageClass: walletImageClass, walletLabelClass: walletLabelClass, icon: icon, iconClass: iconClass }))));
}
exports.default = ConnectMultiWallet;
