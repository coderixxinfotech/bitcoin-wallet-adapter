"use client";

// What happens in this file:
// - UI for connecting to multiple Bitcoin wallets and capturing a connection signature
// - Uses Redux store for network; no `network` prop is accepted or used
// - Emits `onSignatureCapture` with signature, message, address, wallet, and redux network

import { readSession } from "../../utils/session";
import React, { useState, useEffect, useCallback, useRef } from "react";
// Connections are delegated to the headless useWalletConnect hook

//reducer
import { useSelector } from "react-redux";
import { RootState } from "../../stores";
import WalletButton from "./WalletButton";
import WalletModal from "./WalletModal";
import { discover, WalletCapability } from "../../utils/providers";
import { useWalletConnect } from "../../hooks";

interface InnerMenuProps {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  disconnect: () => void;
}

// Type for the InnerMenu prop in the WalletButton component
type InnerMenuType = React.ComponentType<InnerMenuProps>;

// Type for signature capture callback
type SignatureCaptureCallback = (signatureData: {
  signature: string;
  message: string;
  address: string;
  wallet: string;
  network: string;
}) => void;

function ConnectMultiWallet({
  buttonClassname,
  modalContainerClass,
  modalContentClass,
  closeButtonClass,
  headingClass,
  walletItemClass,
  walletImageClass,
  walletLabelClass,
  InnerMenu,
  icon,
  iconClass,
  balance,
  connectionMessage,
  fractal,
  supportedWallets,
  requiredCapabilities,
  onSignatureCapture,
}: {
  buttonClassname?: string;
  modalContainerClass?: string;
  modalContentClass?: string;
  closeButtonClass?: string;
  headingClass?: string;
  walletItemClass?: string;
  walletImageClass?: string;
  walletLabelClass?: string;
  InnerMenu?: InnerMenuType;
  icon?: string;
  iconClass?: string;
  balance?: number;
  connectionMessage?: string;
  fractal?: boolean;
  supportedWallets?: string[];
  requiredCapabilities?: WalletCapability[];
  onSignatureCapture?: SignatureCaptureCallback;
}) {
  // Keep the latest onSignatureCapture without causing effect re-runs
  const onSignatureCaptureRef = useRef<SignatureCaptureCallback | undefined>(onSignatureCapture);
  useEffect(() => {
    onSignatureCaptureRef.current = onSignatureCapture;
  }, [onSignatureCapture]);

  // Signature is handled in the hook; this component does not sign directly
  const { connect, disconnect: disconnectFunc, signature, isLoading, error } = useWalletConnect();
  const walletDetails = useSelector(
    (state: RootState) => state.general.walletDetails
  );
  const redux_network = useSelector((state: RootState) =>
    state.general.network
  );
  const lastWallet = useSelector(
    (state: RootState) => state.general.lastWallet
  );

  const [open, setOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const handleOpen = () => { setAttempted(false); setOpen(true); };
  const handleClose = () => setOpen(false);
  const wallets = open ? discover(redux_network, fractal).filter(item =>
    (!supportedWallets?.length || supportedWallets.some(name => name.toLowerCase() === item.connector)) &&
    (!requiredCapabilities || requiredCapabilities.every(cap => item.capabilities?.includes(cap)))
  ) : [];
  const choose = async (id: string) => {
    setAttempted(true);
    try {
      await connect(id, { fractal });
      handleClose();
    } catch {
      // The hook exposes the error for the modal and host subscribers.
    }
  };

  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);

  const handleMenuOpen = (event: React.MouseEvent<HTMLButtonElement>) => {
    // console.log("opening menu...");
    setAnchorEl(event.currentTarget);
  };
  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  //disconnect
  const disconnect = useCallback(() => {
    disconnectFunc();
    handleMenuClose();
  }, [disconnectFunc]);

  useEffect(() => {
    if (!onSignatureCaptureRef.current) return;
    if (!signature || !walletDetails?.ordinal) return;
    const session = readSession();
    if (!session || session.signature !== signature || session.details.ordinal !== walletDetails.ordinal) return;
    const msg = session.message;
    onSignatureCaptureRef.current({
      signature,
      message: msg,
      address: walletDetails.ordinal,
      wallet: walletDetails.wallet || '',
      network: redux_network.toLowerCase(),
    });
  }, [signature, walletDetails?.ordinal, walletDetails?.wallet, redux_network]);

  return (
    <>
      <div>
        <WalletButton
          wallets={wallets}
          lastWallet={lastWallet}
          walletDetails={walletDetails}
          handleMenuOpen={handleMenuOpen}
          handleMenuClose={handleMenuClose}
          handleOpen={handleOpen}
          handleClose={handleClose}
          anchorEl={anchorEl}
          disconnect={disconnect}
          menuOpen={menuOpen}
          classname={buttonClassname}
          InnerMenu={InnerMenu}
          balance={balance}
          fractal={fractal}
        />

        <WalletModal
          open={open}
          handleClose={handleClose}
          wallets={wallets}
          choose={choose}
          pending={isLoading}
          problem={attempted ? error?.message : undefined}
          modalContainerClass={modalContainerClass}
          modalContentClass={modalContentClass}
          closeButtonClass={closeButtonClass}
          headingClass={headingClass}
          walletItemClass={walletItemClass}
          walletImageClass={walletImageClass}
          walletLabelClass={walletLabelClass}
          icon={icon}
          iconClass={iconClass}
        />
      </div>
    </>
  );
}

export default ConnectMultiWallet;
