import { createContext, useContext, useEffect, useMemo } from 'react';
import { onAccessLost } from '../api.js';
import { useApi } from './useApi.js';

const AccountContext = createContext(null);

/** Keeps the signed-in person in one place, so every page agrees on who it is. */
export function AccountProvider({ children }) {
  const { data, error, reload, setData: setAccount } = useApi('/account');
  const signedOut = error?.status === 401;

  useEffect(
    () => onAccessLost((code) => (code === 'NOT_SIGNED_IN' ? setAccount(null) : reload())),
    [reload, setAccount],
  );

  const value = useMemo(
    () => ({
      account: data ?? null,
      known: data !== undefined || signedOut,
      error,
      reload,
      setAccount,
    }),
    [data, signedOut, error, reload, setAccount],
  );
  return <AccountContext value={value}>{children}</AccountContext>;
}

/** `account` is null when nobody is signed in, and `known` is false until that is certain. */
export const useAccount = () => useContext(AccountContext);
