import { useCallback } from "react";
import { useDispatch } from "react-redux";
import { setLastWallet, setWalletDetails, setSignature } from "../stores/reducers/generalReducer";
import { clearSession } from "../utils/session";

export default function useDisconnect() {
  const dispatch = useDispatch();
  return useCallback(() => {
    clearSession();
    dispatch(setLastWallet(""));
    dispatch(setWalletDetails(null));
    dispatch(setSignature(""));
  }, [dispatch]);
}
