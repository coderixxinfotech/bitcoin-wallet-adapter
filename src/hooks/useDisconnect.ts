import { useCallback } from "react";
import { useDispatch, useStore } from "react-redux";
import { setLastWallet, setWalletDetails, setSignature } from "../stores/reducers/generalReducer";
import { clearSession } from "../utils/session";

export const pendingConnections = new WeakMap<object, object>();

export default function useDisconnect() {
  const dispatch = useDispatch();
  const store = useStore();
  return useCallback(() => {
    pendingConnections.delete(store);
    clearSession();
    dispatch(setLastWallet(""));
    dispatch(setWalletDetails(null));
    dispatch(setSignature(""));
  }, [dispatch, store]);
}
