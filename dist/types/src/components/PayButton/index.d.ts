import React from "react";
type PayButtonProps = {
    amount: number;
    buttonClassname?: string;
} & ({
    recipient: string;
    receipient?: never;
} | {
    /** @deprecated Use recipient. */
    receipient: string;
    recipient?: never;
});
export default function PayButton({ amount, recipient, receipient, buttonClassname }: PayButtonProps): React.JSX.Element;
export {};
