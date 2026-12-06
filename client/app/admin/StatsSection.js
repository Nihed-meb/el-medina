'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Users, MessageSquare, Wrench, Eye, Heart, Bell, Mail, TrendingUp, TrendingDown, Minus, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';

const PERIODS = [[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '12 mois']];
const SERIES = [
  ['annonces', 'Annonces publiées'],
  ['users', 'Nouveaux utilisateurs'],
  ['messages', 'Messages reçus'],
];
const nf = (n) => Number(n || 0).toLocaleString('fr-FR');
const fmtDay = (iso, long) => new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', long ? { weekday: 'short', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });

/* ---------- tuile KPI avec évolution ---------- */
function Kpi({ icon: Icon, label, now, prev, period }) {
  const diff = now - prev;
  const pct = prev ? Math.round((diff / prev) * 100) : null;
  const Trend = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;
  return (
    <div className="card st-kpi">
      <div className="st-kpi-top"><span className="ic"><Icon size={20} /></span><span className="lbl">{label}</span></div>
      <b>{nf(now)}</b>
      <span className={`st-delta ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>
        <Trend size={14} aria-hidden="true" />
        {diff === 0 ? 'Stable' : `${diff > 0 ? '+' : ''}${nf(diff)}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct} %)` : ''}`}
        <span className="muted"> vs {period} précédents</span>
      </span>
    </div>
  );
}

/* ---------- courbe d'activité (une série, survol = réticule + infobulle) ---------- */
function AreaChart({ data, label, weekly }) {
  const ref = useRef(null);
  const [w, setW] = useState(760);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const H = 240, P = { t: 16, r: 12, b: 28, l: 34 };
  const iw = w - P.l - P.r, ih = H - P.t - P.b;
  const max = Math.max(4, ...data.map((d) => d.value));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i) => P.l + (data.length < 2 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v) => P.t + ih - (v / nice) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${P.t + ih} L${x(0)},${P.t + ih} Z`;
  const ticks = [0, nice / 4, nice / 2, (3 * nice) / 4, nice];
  const every = Math.ceil(data.length / Math.max(2, Math.floor(iw / 90)));

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = Math.round(((px - P.l) / iw) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  };
  const h = hover != null ? data[hover] : null;

  return (
    <div className="st-area" ref={ref}>
      <svg width={w} height={H} role="img" aria-label={`${label} : ${data.reduce((s, d) => s + d.value, 0)} sur la période`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="stFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1d4ed8" stopOpacity=".22" />
            <stop offset="1" stopColor="#1d4ed8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} className="st-grid" />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" className="st-axis">{nf(t)}</text>
          </g>
        ))}
        {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (
          <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle" className="st-axis">{fmtDay(d.date)}</text>
        ))}
        <path d={area} fill="url(#stFill)" />
        <path d={line} fill="none" stroke="#1d4ed8" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={P.t + ih} className="st-cross" />
            <circle cx={x(hover)} cy={y(h.value)} r="5" fill="#1d4ed8" stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div className="st-tip" style={{ left: Math.min(Math.max(x(hover), 80), w - 80), top: y(h.value) - 12 }}>
          <span>{weekly ? `Semaine du ${fmtDay(h.date)}` : fmtDay(h.date, true)}</span>
          <b>{nf(h.value)}</b> {label.toLowerCase()}
        </div>
      )}
    </div>
  );
}

/* ---------- barres horizontales (une seule teinte, valeur lisible) ---------- */
function HBars({ items, empty = 'Aucune donnée' }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  const total = items.reduce((s, i) => s + i.count, 0);
  if (!items.length) return <p className="muted st-empty">{empty}</p>;
  return (
    <ul className="st-hbars">
      {items.map((it) => (
        <li key={it.key} title={`${it.label} : ${nf(it.count)} (${total ? Math.round((it.count / total) * 100) : 0} %)`}>
          <span className="l">{it.label}</span>
          <span className="track"><span className="fill" style={{ width: `${(it.count / max) * 100}%` }} /></span>
          <b>{nf(it.count)}</b>
        </li>
      ))}
    </ul>
  );
}

/* ---------- répartition des statuts (couleurs d'état + icône + libellé) ---------- */
const STATUS_ICON = { online: CheckCircle2, pending: Clock, rejected: XCircle };
function StatusBar({ items }) {
  const total = items.reduce((s, i) => s + i.count, 0) || 1;
  return (
    <div>
      <div className="st-stack" role="img" aria-label={items.map((i) => `${i.label} ${i.count}`).join(', ')}>
        {items.filter((i) => i.count).map((i) => (
          <span key={i.key} className={`seg ${i.key}`} style={{ width: `${(i.count / total) * 100}%` }} title={`${i.label} : ${i.count}`} />
        ))}
      </div>
      <ul className="st-legend">
        {items.map((i) => {
          const I = STATUS_ICON[i.key];
          return <li key={i.key} className={i.key}><I size={16} aria-hidden="true" /> {i.label} <b>{nf(i.count)}</b> <span className="muted">({Math.round((i.count / total) * 100)} %)</span></li>;
        })}
      </ul>
    </div>
  );
}

export default function StatsSection() {
  const [days, setDays] = useState(30);
  const [serie, setSerie] = useState('annonces');
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [table, setTable] = useState(false);

  useEffect(() => {
    setS(null);
    adminApi(`/api/admin/stats/details?days=${days}`).then(setS).catch((e) => setError(e.message));
  }, [days]);

  const period = PERIODS.find(([d]) => d === days)[1];
  const serieLabel = SERIES.find(([k]) => k === serie)[1];
  const data = useMemo(() => s?.series[serie] || [], [s, serie]);

  return (
    <>
      <div className="admin-head">
        <div><h1>Statistiques</h1><p className="sub" style={{ marginBottom: 0 }}>Activité et audience d’El Medina</p></div>
        <div className="st-seg" role="group" aria-label="Période">
          {PERIODS.map(([d, l]) => <button key={d} type="button" aria-pressed={days === d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{l}</button>)}
        </div>
      </div>

      {!s ? <div className="card empty">{error || 'Chargement…'}</div> : (
        <>
          <div className="st-kpis">
            <Kpi icon={FileText} label="Nouvelles annonces" {...s.totals.annonces} period={period} />
            <Kpi icon={Users} label="Nouveaux utilisateurs" {...s.totals.users} period={period} />
            <Kpi icon={MessageSquare} label="Messages reçus" {...s.totals.messages} period={period} />
            <Kpi icon={Wrench} label="Nouveaux services" {...s.totals.services} period={period} />
          </div>

          <div className="card st-card">
            <div className="st-card-head">
              <h2>Évolution — {serieLabel.toLowerCase()}</h2>
              <div className="st-seg sm" role="group" aria-label="Indicateur">
                {SERIES.map(([k, l]) => <button key={k} type="button" aria-pressed={serie === k} className={serie === k ? 'on' : ''} onClick={() => setSerie(k)}>{l}</button>)}
              </div>
            </div>
            <AreaChart data={data} label={serieLabel} weekly={s.step === 7} />
            <button type="button" className="st-link" onClick={() => setTable((t) => !t)} aria-expanded={table}>{table ? 'Masquer le tableau' : 'Voir les données en tableau'}</button>
            {table && (
              <div className="table-wrap st-table">
                <table className="admin-table">
                  <thead><tr><th>{s.step === 7 ? 'Semaine du' : 'Jour'}</th><th>{serieLabel}</th></tr></thead>
                  <tbody>{data.slice().reverse().map((d) => <tr key={d.date}><td>{fmtDay(d.date, true)}</td><td><b>{d.value}</b></td></tr>)}</tbody>
                </table>
              </div>
            )}
          </div>

          <div className="st-grid2">
            <div className="card st-card"><h2>Annonces par catégorie</h2><HBars items={s.byCategory} /></div>
            <div className="card st-card"><h2>Top 10 des wilayas</h2><HBars items={s.byWilaya} /></div>
          </div>

          <div className="st-grid2">
            <div className="card st-card"><h2>Statut des annonces</h2><StatusBar items={s.byStatus} /><h2 style={{ marginTop: 26 }}>Type de transaction</h2><HBars items={s.byDeal} /></div>
            <div className="card st-card">
              <h2>Annonces les plus vues</h2>
              <ol className="st-top">
                {s.topViewed.map((a, i) => (
                  <li key={a.id}><span className="rank">{i + 1}</span><div><b>{a.title}</b><span className="muted">{a.category}</span></div><span className="v"><Eye size={15} aria-hidden="true" /> {nf(a.views)}</span></li>
                ))}
              </ol>
            </div>
          </div>

          <div className="st-grid3">
            <div className="card st-card"><h2>Services par type</h2><HBars items={s.servicesByType} /></div>
            <div className="card st-card"><h2>Utilisateurs par type</h2><HBars items={s.usersByType} /></div>
            <div className="card st-card"><h2>Demandes de contact par sujet</h2><HBars items={s.contactsBySubject} empty="Aucune demande" /></div>
          </div>

          <div className="st-eng">
            <div className="card"><Eye size={20} /><b>{nf(s.engagement.views)}</b><span>vues d’annonces</span></div>
            <div className="card"><Heart size={20} /><b>{nf(s.engagement.favorites)}</b><span>favoris enregistrés</span></div>
            <div className="card"><Mail size={20} /><b>{nf(s.engagement.newsletter)}</b><span>inscrits newsletter</span></div>
            <div className="card"><Bell size={20} /><b>{nf(s.engagement.alerts)}</b><span>alertes actives</span></div>
          </div>
        </>
      )}
    </>
  );
}
