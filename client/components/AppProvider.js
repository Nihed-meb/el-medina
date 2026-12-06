'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiSend, getToken } from '@/lib/api';
import { DICT } from '@/lib/i18n';

const Ctx = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [lang, setLangState] = useState('fr');
  // Compteurs non lus (messagerie + notifications), rafraîchis toutes les 30 s et au retour sur l'onglet.
  const [inbox, setInbox] = useState({ messages: 0, notifications: 0 });
  const refreshInbox = useCallback(async () => {
    if (!getToken()) return setInbox({ messages: 0, notifications: 0 });
    try { setInbox(await apiSend('/api/me/summary', { method: 'GET' })); } catch { /* hors ligne */ }
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setFavorites([]); setReady(true); return; }
    try {
      const me = await apiSend('/api/auth/me', { method: 'GET' });
      setUser(me);
      setFavorites(await apiSend('/api/me/favorites', { method: 'GET' }));
    } catch {
      localStorage.removeItem('em_token');
      setUser(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const saved = localStorage.getItem('em_lang');
    if (saved === 'ar') setLangState('ar');
  }, [refresh]);

  useEffect(() => {
    if (!user) { setInbox({ messages: 0, notifications: 0 }); return; }
    refreshInbox();
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshInbox(); }, 30000);
    const onFocus = () => document.visibilityState === 'visible' && refreshInbox();
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onFocus); };
  }, [user, refreshInbox]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const login = (token, u) => {
    localStorage.setItem('em_token', token);
    setUser(u);
    refresh();
  };
  const logout = () => {
    localStorage.removeItem('em_token');
    setUser(null);
    setFavorites([]);
  };
  const toggleFavorite = async (id) => {
    if (!user) return false;
    setFavorites(await apiSend(`/api/me/favorites/${id}`));
    return true;
  };
  const setLang = (l) => { setLangState(l); localStorage.setItem('em_lang', l); };
  const t = (key) => DICT[lang]?.[key] ?? DICT.fr[key] ?? key;

  return (
    <Ctx.Provider value={{ user, ready, login, logout, favorites, toggleFavorite, lang, setLang, t, refresh, inbox, refreshInbox }}>
      {children}
    </Ctx.Provider>
  );
}

export const useApp = () => useContext(Ctx);
