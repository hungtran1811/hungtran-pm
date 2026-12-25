import { createContext, useContext, useLayoutEffect } from 'react';

export const AdminShellChromeContext = createContext(null);

export function useAdminPageChrome(title, actions = null) {
  const chrome = useContext(AdminShellChromeContext);
  useLayoutEffect(() => {
    if (!chrome) return undefined;
    chrome.setChrome(title, actions);
    return () => chrome.setChrome('', null);
  }, [chrome, title, actions]);
}
