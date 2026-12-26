// What happens in this file:
// - Exposes `WalletProvider` that wires MUI Theme, ConnectionStatus, and Redux store
// - Applies initial network from `customAuthOptions.network` into Redux
// - Automatically disconnects the connected wallet whenever the Redux `network` changes
//   to prevent cross-network mismatches across all hooks and operations
"use client";
import React, { ReactNode, useEffect, useRef } from "react";

import useWalletEffect from "../hooks/useWalletEffect";
import { ConnectionStatusProvider } from "./ConnectionStatus";

//mui
import ThemeWrapper from "./mui/ThemeProvider";

// Redux
import { Provider, useDispatch, useSelector } from "react-redux";
import { bwaStore } from "../stores";
import type { RootState } from "../stores";

import { AuthOptionsArgs } from "../types";
import { setNetwork } from "../stores/reducers/generalReducer";
import useDisconnect from "../hooks/useDisconnect";
import { addNotification } from "../stores/reducers/notificationReducers";

interface WalletProviderProps {
  children: ReactNode;
  customAuthOptions?: AuthOptionsArgs; // Assuming AuthOptionsArgs is already defined as in the previous example
}

function WalletProvider({ children, customAuthOptions }: WalletProviderProps) {
  return (
    <ThemeWrapper>
        <ConnectionStatusProvider>
          <Provider store={bwaStore}>
            <SetNetwork customAuthOptions={customAuthOptions}>{children}</SetNetwork>
          </Provider>
        </ConnectionStatusProvider>
    </ThemeWrapper>
  );
}

const SetNetwork = ({ customAuthOptions, children }: WalletProviderProps) => {
  const dispatch = useDispatch();
  const network = useSelector((s: RootState) => s.general.network);
  const walletDetails = useSelector((s: RootState) => s.general.walletDetails);
  const disconnect = useDisconnect();
  useWalletEffect(walletDetails, disconnect, network);
  const [initialized, setInitialized] = React.useState(!customAuthOptions?.network || customAuthOptions.network === network);
  const prevNetworkRef = useRef<string | null>(network ?? null);

  // Apply initial network from customAuthOptions (if provided)
  useEffect(() => {
    if (customAuthOptions?.network) {
      dispatch(setNetwork(customAuthOptions.network));
    }
    setInitialized(true);
  }, [customAuthOptions?.network, dispatch]);

  // Auto-disconnect wallet whenever Redux network changes
  useEffect(() => {
    const prev = prevNetworkRef.current;
    if (prev && network && prev !== network) {
      if (walletDetails) {
        disconnect();
        // Notify user about the enforced disconnect on network switch
        dispatch(
          addNotification({
            id: Date.now(),
            message: `Network changed to ${network}. Wallet disconnected to prevent cross-network issues.`,
            open: true,
            severity: "info",
          })
        );
      }
    }
    prevNetworkRef.current = network ?? null;
  }, [network, walletDetails, disconnect]);

  return initialized ? <>{children}</> : null;
};

export default WalletProvider;
