'use client';

import { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useApp } from '@/components/AppProvider';

/** Fenêtre de confirmation (remplace window.confirm) : Échap ou clic à l'extérieur pour annuler. */
export default function Confirm({ title, text, okLabel = 'Supprimer', busyLabel = 'Suppression…', danger = true, busy, onOk, onClose, children, disabled }) {
  const { t } = useApp();
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, busy]);
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <form className="modal us-confirm" role="alertdialog" aria-modal="true" aria-labelledby="us-confirm-t" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onOk(); }}>
        <button type="button" className="us-confirm-x" aria-label={t('Fermer')} onClick={onClose} disabled={busy}><X size={18} /></button>
        <span className={`us-confirm-ic ${danger ? 'danger' : ''}`}>{danger ? <Trash2 size={22} /> : <AlertTriangle size={22} />}</span>
        <h3 id="us-confirm-t">{title}</h3>
        {text && <p className="muted">{text}</p>}
        {children}
        <div className="us-confirm-btns">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>{t('Annuler')}</button>
          <button type="submit" className={`btn ${danger ? 'btn-danger' : 'btn-yellow'}`} disabled={busy || disabled} autoFocus={!children}>{busy ? t(busyLabel) : t(okLabel)}</button>
        </div>
      </form>
    </div>
  );
}
