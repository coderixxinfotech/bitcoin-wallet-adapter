import React from "react";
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
declare const WalletModal: React.FC<WalletModalProps>;
export default WalletModal;
