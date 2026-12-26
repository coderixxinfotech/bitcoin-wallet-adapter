import { useCallback, useState } from "react";
import type { CommonSignResponse } from "../types";
import { BWAError, BWAErrorCode } from "../utils/errorHandler";

/** @deprecated Leather is no longer supported. Use useSignTx with an active provider. */
export function useLeatherSign(_options?: { hex?: string; signAtIndex?: number[]; allowedSighash?: number[] }): CommonSignResponse {
  const [error, setError] = useState<Error | null>(null);
  const sign = useCallback(async () => {
    setError(new BWAError(BWAErrorCode.UNSUPPORTED_WALLET, "Leather is no longer supported."));
  }, []);
  return { sign, error, loading: false, result: null };
}
