import { render, screen } from "@testing-library/react";
import { WalletProvider, ConnectButton } from "../index";
import React from 'react'
it("ConnectButton", () => {
  render(<WalletProvider><ConnectButton /></WalletProvider>);

  const button = screen.getByText(/Connect Wallet/i); // Get the button by its text

  expect(button).toBeTruthy();
});
