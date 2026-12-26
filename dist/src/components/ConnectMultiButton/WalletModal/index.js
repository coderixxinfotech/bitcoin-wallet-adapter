"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = __importStar(require("react"));
const material_1 = require("@mui/material");
const rx_1 = require("react-icons/rx");
const fa_1 = require("react-icons/fa");
const WalletModal = ({ open, handleClose, wallets, choose, pending, problem, modalContainerClass, modalContentClass, closeButtonClass, headingClass, walletItemClass, walletImageClass, walletLabelClass, icon, iconClass, iconContainerClass, }) => {
    const [currentTheme, setCurrentTheme] = (0, react_1.useState)('light');
    // Auto detect theme based on system preference
    (0, react_1.useEffect)(() => {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setCurrentTheme(isDark ? 'dark' : 'light');
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (e) => setCurrentTheme(e.matches ? 'dark' : 'light');
        mediaQuery.addEventListener('change', handler);
        return () => mediaQuery.removeEventListener('change', handler);
    }, []);
    const isDark = currentTheme === 'dark';
    // Theme-aware classes matching WalletPopup design with bwa- prefix
    const themes = {
        light: {
            overlay: 'bwa-bg-black/50 bwa-backdrop-blur-sm',
            modal: 'bwa-bg-white bwa-shadow-2xl bwa-border bwa-border-gray-200',
            header: 'bwa-text-gray-900',
            closeButton: 'bwa-bg-gray-100 hover:bwa-bg-red-100 bwa-text-gray-600 hover:bwa-text-red-600 bwa-border bwa-border-gray-200 hover:bwa-border-red-200',
            walletCard: 'bwa-bg-white bwa-border bwa-border-gray-200 hover:bwa-border-blue-300 bwa-text-gray-900 hover:bwa-shadow-lg',
            walletLabel: 'bwa-text-gray-900',
            noWalletText: 'bwa-text-gray-600',
        },
        dark: {
            overlay: 'bwa-bg-black/70 bwa-backdrop-blur-sm',
            modal: 'bwa-bg-gray-900 bwa-shadow-2xl bwa-border bwa-border-gray-700',
            header: 'bwa-text-white',
            closeButton: 'bwa-bg-gray-800 hover:bwa-bg-red-900 bwa-text-white hover:bwa-text-white bwa-border bwa-border-gray-600 hover:bwa-border-red-600',
            walletCard: 'bwa-bg-gray-800 bwa-border bwa-border-gray-700 hover:bwa-border-blue-500 bwa-text-white hover:bwa-shadow-xl',
            walletLabel: 'bwa-text-white',
            noWalletText: 'bwa-text-gray-400',
        }
    };
    const currentThemes = themes[currentTheme];
    return (react_1.default.createElement(material_1.Modal, { open: open, onClose: handleClose, "aria-labelledby": "wallet-modal-title", "aria-describedby": "wallet-modal-description", sx: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: 2,
        } },
        react_1.default.createElement("div", { role: "dialog", "aria-modal": "true", "aria-labelledby": "wallet-modal-title", "aria-describedby": "wallet-modal-description", className: `bwa-fixed bwa-inset-0 bwa-flex bwa-items-center bwa-justify-center bwa-p-4 ${currentThemes.overlay} ${modalContainerClass || ''}` },
            react_1.default.createElement("div", { className: `
          ${currentThemes.modal}
          bwa-max-h-full bwa-overflow-y-auto bwa-rounded-2xl bwa-p-6 bwa-w-full bwa-max-w-md bwa-mx-auto bwa-relative
          bwa-transform bwa-transition-all bwa-duration-300 bwa-scale-100
          ${modalContentClass || ''}
        ` },
                react_1.default.createElement("button", { type: "button", "aria-label": "Close wallet picker", onClick: handleClose, className: `
              bwa-absolute bwa-top-4 bwa-right-4 bwa-p-2 bwa-rounded-lg bwa-transition-all bwa-duration-200
              ${currentThemes.closeButton}
              ${closeButtonClass || ''}
            ` },
                    react_1.default.createElement(rx_1.RxCross1, { className: "text-lg" })),
                react_1.default.createElement("div", { className: "bwa-text-center bwa-mb-5" },
                    react_1.default.createElement("div", { className: "bwa-flex bwa-justify-center bwa-mb-4" },
                        react_1.default.createElement("div", { className: `bwa-p-4 bwa-rounded-2xl ${isDark ? 'bwa-bg-blue-900/20' : 'bwa-bg-blue-50'} ${iconContainerClass || ''}` }, icon ? (react_1.default.createElement("img", { src: icon, alt: "App Logo", className: `bwa-w-16 bwa-h-16 bwa-object-contain bwa-rounded-lg ${iconClass || ''}`, style: { maxWidth: '64px', maxHeight: '64px' } })) : (react_1.default.createElement(fa_1.FaWallet, { className: `bwa-text-4xl ${isDark ? 'bwa-text-blue-400' : 'bwa-text-blue-600'}` })))),
                    react_1.default.createElement("h2", { id: "wallet-modal-title", className: `
              bwa-text-2xl bwa-font-bold bwa-mb-2 ${currentThemes.header}
              ${headingClass || ''}
            ` }, "Connect Your Wallet"),
                    react_1.default.createElement("p", { id: "wallet-modal-description", className: `bwa-text-sm ${currentThemes.noWalletText}` }, "Choose a wallet and sign the connection message.")),
                react_1.default.createElement("div", { className: "bwa-space-y-3 bwa-px-1 bwa-py-1" }, wallets && (wallets === null || wallets === void 0 ? void 0 : wallets.length) > 0 ? (wallets.map(item => (react_1.default.createElement("button", { type: "button", key: item.connector, disabled: pending, onClick: () => choose(item.connector), className: `bwa-w-full bwa-p-3 focus-visible:bwa-outline focus-visible:bwa-outline-2 focus-visible:bwa-outline-blue-500 bwa-rounded-xl bwa-transition-all bwa-duration-200 motion-reduce:bwa-transition-none ${currentThemes.walletCard} ${walletItemClass || ''}` },
                    react_1.default.createElement("div", { className: "bwa-flex bwa-items-center bwa-justify-between" },
                        react_1.default.createElement("div", { className: "bwa-flex bwa-items-center bwa-gap-4" },
                            item.logo ? (react_1.default.createElement("span", { "aria-hidden": true, className: `bwa-logo-${item.connector} bwa-bg-contain bwa-bg-center bwa-bg-no-repeat bwa-w-9 bwa-h-9 bwa-rounded-lg ${walletImageClass || ''}` })) : react_1.default.createElement(fa_1.FaWallet, { "aria-hidden": true, className: "bwa-w-9 bwa-h-9" }),
                            react_1.default.createElement("div", { className: "bwa-flex bwa-flex-col" },
                                react_1.default.createElement("h5", { className: `bwa-font-semibold bwa-text-base ${currentThemes.walletLabel} ${walletLabelClass || ''}` }, item.label)))))))) : (react_1.default.createElement("div", { className: `bwa-text-center bwa-py-8 ${currentThemes.noWalletText}` },
                    react_1.default.createElement(fa_1.FaWallet, { className: "bwa-mx-auto bwa-text-4xl bwa-mb-4 bwa-opacity-50" }),
                    react_1.default.createElement("p", { className: "bwa-text-lg bwa-font-medium bwa-mb-2" }, "No Wallets Found"),
                    react_1.default.createElement("p", { className: "bwa-text-sm" }, "Check your wallet extension, selected network and required features.")))),
                pending && react_1.default.createElement("p", { role: "status", className: currentThemes.header }, "Waiting for wallet approval\u2026"),
                !pending && problem && react_1.default.createElement("p", { role: "alert", className: currentThemes.header }, problem)))));
};
exports.default = WalletModal;
