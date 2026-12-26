"use client";
import React from "react";
import { PayButton } from "bitcoin-wallet-adapter";

// A host must explicitly supply a recipient for the selected network.
export default function TestMintButton({ recipient }: { recipient: string }) {
  return <PayButton recipient={recipient} amount={2000} />;
}
