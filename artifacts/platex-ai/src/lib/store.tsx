import React, { createContext, useContext, useState, useEffect } from 'react';

type AppContextType = {
  activePersonaId: string | undefined;
  setActivePersonaId: (id: string | undefined) => void;
  isOfflineMode: boolean;
  setOfflineMode: (offline: boolean) => void;
};

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [activePersonaId, setActivePersonaId] = useState<string | undefined>(
    localStorage.getItem('platex_persona') || undefined
  );
  const [isOfflineMode, setOfflineMode] = useState<boolean>(
    localStorage.getItem('platex_offline') === 'true'
  );

  useEffect(() => {
    if (activePersonaId) localStorage.setItem('platex_persona', activePersonaId);
    else localStorage.removeItem('platex_persona');
  }, [activePersonaId]);

  useEffect(() => {
    localStorage.setItem('platex_offline', String(isOfflineMode));
  }, [isOfflineMode]);

  return (
    <AppContext.Provider value={{ activePersonaId, setActivePersonaId, isOfflineMode, setOfflineMode }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("Missing AppProvider");
  return ctx;
};
