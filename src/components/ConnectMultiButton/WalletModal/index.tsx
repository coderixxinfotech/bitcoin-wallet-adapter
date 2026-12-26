import React, { useState, useEffect } from "react";
import { Modal } from "@mui/material";
import { RxCross1 } from "react-icons/rx";
import { FaWallet } from "react-icons/fa";
import { IAvailableWallet } from "../../../types";
interface WalletModalProps {
  open: boolean;
  handleClose: () => void;
  wallets: IAvailableWallet[];
  choose: (id: string) => Promise<void>;
  pending: boolean;
  problem?: string;
  modalContainerClass?: string;
  modalContentClass?: string;
  closeButtonClass?: string;
  headingClass?: string;
  walletItemClass?: string;
  walletImageClass?: string;
  walletLabelClass?: string;

  icon?: string;
  iconClass?: string;
  iconContainerClass?: string;
}

const WalletModal: React.FC<WalletModalProps> = ({
  open,
  handleClose,
  wallets,
  choose, pending, problem,
  modalContainerClass,
  modalContentClass,
  closeButtonClass,
  headingClass,
  walletItemClass,
  walletImageClass,
  walletLabelClass,
  icon,
  iconClass,
  iconContainerClass,
}) => {
  const [currentTheme, setCurrentTheme] = useState<'light' | 'dark'>('light');

  // Auto detect theme based on system preference
  useEffect(() => {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setCurrentTheme(isDark ? 'dark' : 'light');

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setCurrentTheme(e.matches ? 'dark' : 'light');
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
  return (
    <Modal
      open={open}
      onClose={handleClose}
      aria-labelledby="wallet-modal-title"
      aria-describedby="wallet-modal-description"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="wallet-modal-title" aria-describedby="wallet-modal-description" className={`bwa-fixed bwa-inset-0 bwa-flex bwa-items-center bwa-justify-center bwa-p-4 ${currentThemes.overlay} ${modalContainerClass || ''}`}>
        <div className={`
          ${currentThemes.modal}
          bwa-max-h-full bwa-overflow-y-auto bwa-rounded-2xl bwa-p-6 bwa-w-full bwa-max-w-md bwa-mx-auto bwa-relative
          bwa-transform bwa-transition-all bwa-duration-300 bwa-scale-100
          ${modalContentClass || ''}
        `}>
          {/* Close Button */}
          <button type="button" aria-label="Close wallet picker"
            onClick={handleClose}
            className={`
              bwa-absolute bwa-top-4 bwa-right-4 bwa-p-2 bwa-rounded-lg bwa-transition-all bwa-duration-200
              ${currentThemes.closeButton}
              ${closeButtonClass || ''}
            `}
          >
            <RxCross1 className="text-lg" />
          </button>

          {/* Header */}
          <div className="bwa-text-center bwa-mb-5">
            <div className="bwa-flex bwa-justify-center bwa-mb-4">
              <div className={`bwa-p-4 bwa-rounded-2xl ${isDark ? 'bwa-bg-blue-900/20' : 'bwa-bg-blue-50'} ${iconContainerClass || ''}`}>
                {icon ? (
                  <img
                    src={icon}
                    alt="App Logo"
                    className={`bwa-w-16 bwa-h-16 bwa-object-contain bwa-rounded-lg ${iconClass || ''}`}
                    style={{ maxWidth: '64px', maxHeight: '64px' }}
                  />
                ) : (
                  <FaWallet className={`bwa-text-4xl ${isDark ? 'bwa-text-blue-400' : 'bwa-text-blue-600'}`} />
                )}
              </div>
            </div>
            <h2 id="wallet-modal-title" className={`
              bwa-text-2xl bwa-font-bold bwa-mb-2 ${currentThemes.header}
              ${headingClass || ''}
            `}>
              Connect Your Wallet
            </h2>
            <p id="wallet-modal-description" className={`bwa-text-sm ${currentThemes.noWalletText}`}>
              Choose a wallet and sign the connection message.
            </p>
          </div>

          {/* Wallet List */}
          <div className="bwa-space-y-3 bwa-px-1 bwa-py-1">
            {wallets && wallets?.length > 0 ? (
              wallets.map(item => (
                <button type="button" key={item.connector}
                  disabled={pending}
                  onClick={() => choose(item.connector)}
                  className={`bwa-w-full bwa-p-3 focus-visible:bwa-outline focus-visible:bwa-outline-2 focus-visible:bwa-outline-blue-500 bwa-rounded-xl bwa-transition-all bwa-duration-200 motion-reduce:bwa-transition-none ${currentThemes.walletCard} ${walletItemClass || ''}`}
                >
                  <div className="bwa-flex bwa-items-center bwa-justify-between">
                    <div className="bwa-flex bwa-items-center bwa-gap-4">
                      {item.logo ? (
                        <span aria-hidden className={`bwa-logo-${item.connector} bwa-bg-contain bwa-bg-center bwa-bg-no-repeat bwa-w-9 bwa-h-9 bwa-rounded-lg ${walletImageClass || ''}`} />
                      ) : <FaWallet aria-hidden className="bwa-w-9 bwa-h-9" />}
                      <div className="bwa-flex bwa-flex-col">
                        <h5 className={`bwa-font-semibold bwa-text-base ${currentThemes.walletLabel} ${walletLabelClass || ''}`}>
                          {item.label}
                        </h5>
                      </div>
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className={`bwa-text-center bwa-py-8 ${currentThemes.noWalletText}`}>
                <FaWallet className="bwa-mx-auto bwa-text-4xl bwa-mb-4 bwa-opacity-50" />
                <p className="bwa-text-lg bwa-font-medium bwa-mb-2">
                  No Wallets Found
                </p>
                <p className="bwa-text-sm">
                  Check your wallet extension, selected network and required features.
                </p>
              </div>
            )}
          </div>

          {pending && <p role="status" className={currentThemes.header}>Waiting for wallet approval…</p>}
          {!pending && problem && <p role="alert" className={currentThemes.header}>{problem}</p>}
        </div>
      </div>
    </Modal>
  );
};


export default WalletModal;
