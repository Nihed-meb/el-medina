'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiSend, getToken } from '@/lib/api';
import { isLang, makeT } from '@/lib/i18n';

const Ctx = createContext(null);

export function AppProvider({ children, initialLang = 'fr' }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [lang, setLangState] = useState(initialLang);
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
  }, [refresh]);

  useEffect(() => {
    if (!user) { setInbox({ messages: 0, notifications: 0 }); return; }
    refreshInbox();
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshInbox(); }, 30000);
    const onFocus = () => document.visibilityState === 'visible' && refreshInbox();
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onFocus); };
  }, [user, refreshInbox]);

  // L'espace admin reste en français, de gauche à droite, quelle que soit la langue du site.
  const pathname = usePathname();
  const isAdmin = pathname === '/admin' || pathname?.startsWith('/admin/');
  useEffect(() => {
    const l = isAdmin ? 'fr' : lang;
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  }, [lang, isAdmin]);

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
  // Langue : cookie (lu par les pages rendues côté serveur) puis rechargement des données de la page.
  const setLang = (l) => {
    if (!isLang(l) || l === lang) return;
    document.cookie = `em_lang=${l}; path=/; max-age=31536000; samesite=lax`;
    setLangState(l);
    router.refresh();
  };
  const t = useMemo(() => makeT(lang), [lang]);

  return (
    <Ctx.Provider value={{ user, ready, login, logout, favorites, toggleFavorite, lang, setLang, t, refresh, inbox, refreshInbox }}>
      {children}
    </Ctx.Provider>
  );
}

export const useApp = () => useContext(Ctx);
