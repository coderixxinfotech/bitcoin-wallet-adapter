import React from "react";
import CustomButton from "../CustomButton";
import { convertSatToBtc } from "../../utils";
import { FaBtc } from "react-icons/fa";
import { usePayBTC } from "../../hooks/usePayBTC";

type PayButtonProps = {
  amount: number;
  buttonClassname?: string;
} & ({ recipient: string; receipient?: never } | {
  /** @deprecated Use recipient. */
  receipient: string;
  recipient?: never;
});

export default function PayButton({ amount, recipient, receipient, buttonClassname }: PayButtonProps) {
  const { payBTC, loading, error, result } = usePayBTC();
  return (
    <div>
      <CustomButton
        type="button"
        icon={FaBtc}
        text={`Pay ${convertSatToBtc(amount)} BTC`}
        disabled={loading}
        aria-busy={loading}
        onClick={() => {
          // Failures are rendered below and emitted by the shared payment hook.
          void payBTC({ address: recipient ?? receipient ?? "", amount }).catch(() => {});
        }}
        className={buttonClassname}
      />
      {error && <span role="alert">{error.message}</span>}
      {result && <span role="status" style={{ overflowWrap: "anywhere" }}>Transaction ID {result}</span>}
    </div>
  );
}
