// Routes de l'espace administrateur : /api/admin/*
// Toutes exigent une session administrateur (cookie em_admin).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, save, nextId } from './db.js';
import { CATEGORIES, SERVICE_TYPES } from './seed-data.js';
import { notify } from './inbox.js';
import { limits, lockedFor, recordFail, clearFails, lockMessage, weakPassword } from './security.js';
import { shieldStats } from './shield.js';
import { audit, newTotpSecret, checkTotp, seal, unseal, newBackupCodes, useBackupCode } from './audit.js';

const chatItems = (d) => d.conversations.flatMap((c) => c.items.map((m) => ({ createdAt: m.at })));

const STATUSES = ['online', 'pending', 'rejected'];
const BADGES = ['', 'une', 'nouveau', 'urgent', 'pro'];

/* ---------- session admin ----------
   Connexion séparée de celle du site : POST /api/admin/login pose un cookie httpOnly
   « em_admin » (JWT signé, scope admin, 8 h). Toutes les routes /api/admin/* l'exigent. */
const COOKIE = 'em_admin';
const SESSION_HOURS = 8;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const fails = new Map(); // clé ip|identifiant → { count, until }

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function setSessionCookie(res, token, maxAgeSec) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSec}${secure}`);
}

export function registerAdmin(app, { upload, publicUser, withMeta, norm, jwtSecret, onOnline = () => {} }) {
  // Session admin : cookie signé (8 h max) + fermeture après 30 min sans activité (vérifiée côté serveur).
  const IDLE_MS = 30 * 60 * 1000;
  const issue = (res, u) => {
    u.adminSeenAt = new Date().toISOString();
    setSessionCookie(res, jwt.sign({ sub: u.id, scope: 'admin', tv: u.tv || 0 }, jwtSecret, { expiresIn: `${SESSION_HOURS}h`, algorithm: 'HS256' }), SESSION_HOURS * 3600);
  };
  const requireAdmin = (req, res, next) => {
    const token = readCookie(req, COOKIE);
    if (!token) return res.status(401).json({ error: 'Session administrateur requise', code: 'NO_SESSION' });
    try {
      const { sub, scope, tv = 0 } = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      const u = db().users.find((x) => x.id === sub);
      if (scope !== 'admin' || !u || u.role !== 'admin' || u.blocked || (u.tv || 0) !== tv) throw new Error('refusé');
      const seen = u.adminSeenAt ? new Date(u.adminSeenAt).getTime() : 0;
      if (Date.now() - seen > IDLE_MS) {
        setSessionCookie(res, '', 0);
        return res.status(401).json({ error: 'Session fermée après 30 minutes d’inactivité, reconnectez-vous', code: 'NO_SESSION', idle: true });
      }
      // Activité enregistrée au plus une fois par minute.
      if (Date.now() - seen > 60000) { u.adminSeenAt = new Date().toISOString(); save(); }
      req.user = u;
      next();
    } catch {
      setSessionCookie(res, '', 0);
      return res.status(401).json({ error: 'Session expirée, reconnectez-vous', code: 'NO_SESSION' });
    }
  };
  const admin = [requireAdmin];

  /** Contrôle du 2e facteur : code de l'application (6 chiffres) ou code de secours. */
  const secondFactor = (u, code) => {
    const secret = u.totp?.enabled ? unseal(u.totp.secret) : null;
    if (!secret) return false;
    const step = checkTotp(secret, code, u.totp.lastStep ?? -1);
    if (step >= 0) { u.totp.lastStep = step; return 'app'; }
    if (useBackupCode(u, code)) return 'backup';
    return false;
  };

  app.post('/api/admin/login', limits.auth, (req, res) => {
    const login = typeof req.body?.login === 'string' ? req.body.login.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 20) : '';
    const key = `${req.ip}|${login}`;
    const f = fails.get(key);
    if (f?.until > Date.now()) {
      const min = Math.ceil((f.until - Date.now()) / 60000);
      return res.status(429).json({ error: `Trop de tentatives. Réessayez dans ${min} minute${min > 1 ? 's' : ''}.` });
    }
    const u = login && db().users.find((x) => x.username.toLowerCase() === login || x.email.toLowerCase() === login);
    // Verrou enregistré sur le compte : vaut pour toutes les instances et toutes les adresses IP.
    const locked = lockedFor(u);
    if (locked) return res.status(429).json({ error: lockMessage(locked) });
    const fail = (why) => {
      if (u?.role === 'admin') {
        const min = recordFail(u);
        audit(req, min ? 'admin_lock' : 'admin_login_fail', { user: u, detail: why === 'code' ? 'Mot de passe correct mais code de vérification incorrect' : 'Mot de passe incorrect' });
        if (min) {
          notify(u.id, { type: 'security', title: 'Espace admin : connexion bloquée', body: `Plusieurs tentatives incorrectes pour votre compte administrateur (adresse ${String(req.ip).replace(/^::ffff:/, '')}). Connexion bloquée ${min} minutes.`, link: '/admin?tab=securite' });
          console.warn(`Compte admin ${u.username} verrouillé ${min} min (IP ${req.ip})`);
          return res.status(429).json({ error: lockMessage(min) });
        }
      }
      const count = (f?.count || 0) + 1;
      fails.set(key, count >= MAX_FAILS ? { count: 0, until: Date.now() + LOCK_MINUTES * 60000 } : { count, until: 0 });
      const left = MAX_FAILS - count;
      return res.status(401).json({ error: count >= MAX_FAILS ? `Trop de tentatives. Compte verrouillé ${LOCK_MINUTES} minutes.` : `${why === 'code' ? 'Code de vérification incorrect' : 'Identifiants incorrects ou compte non administrateur'}. ${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.`, ...(why === 'code' ? { need2fa: true } : {}) });
    };
    const ok = u && bcrypt.compareSync(password, u.passwordHash) && u.role === 'admin' && !u.blocked;
    if (!ok) return fail('mot de passe');
    // Double authentification : le mot de passe seul ne suffit pas.
    if (u.totp?.enabled) {
      if (!code) return res.status(401).json({ need2fa: true, error: 'Entrez le code à 6 chiffres de votre application d’authentification.' });
      const how = secondFactor(u, code);
      if (!how) return fail('code');
      if (how === 'backup') audit(req, 'backup_code_used', { user: u, detail: `${u.totp.backup.length} code(s) de secours restant(s)` });
    }
    fails.delete(key);
    clearFails(u);
    u.lastAdminLogin = new Date().toISOString();
    issue(res, u);
    audit(req, 'admin_login', { user: u, detail: u.totp?.enabled ? 'avec double authentification' : 'mot de passe seul' });
    res.json({ user: publicUser(u), expiresIn: SESSION_HOURS * 3600 });
  });

  app.post('/api/admin/logout', (_req, res) => {
    setSessionCookie(res, '', 0);
    res.json({ ok: true });
  });

  /* ---------- sécurité du compte administrateur ---------- */
  const LOG_TYPES = ['admin_login', 'admin_login_fail', 'admin_lock', 'password_change', '2fa_on', '2fa_off', 'sessions_revoked', 'backup_code_used', 'backup_codes_new', 'user_lock', 'user_deleted', 'user_role', 'user_blocked', 'abuse_block'];
  app.get('/api/admin/security', ...admin, (req, res) => {
    const u = req.user;
    const log = (db().securityLog || []).filter((e) => LOG_TYPES.includes(e.type)).slice(-80).reverse();
    res.json({
      twoFactor: !!u.totp?.enabled,
      backupLeft: u.totp?.enabled ? (u.totp.backup || []).length : 0,
      lastAdminLogin: u.lastAdminLogin || null,
      passwordChangedAt: u.passwordChangedAt || null,
      idleMinutes: IDLE_MS / 60000,
      sessionHours: SESSION_HOURS,
      shield: { ...shieldStats(), blocked24h: (db().securityLog || []).filter((e) => e.type === 'abuse_block' && Date.now() - new Date(e.at).getTime() < 864e5).length },
      log,
    });
  });

  const checkPassword = (req) => typeof req.body?.password === 'string' && bcrypt.compareSync(req.body.password.slice(0, 128), req.user.passwordHash);

  // Étape 1 : nouveau secret (pas encore actif), à saisir dans l'application d'authentification.
  app.post('/api/admin/2fa/setup', limits.auth, ...admin, (req, res) => {
    if (!checkPassword(req)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
    const secret = newTotpSecret();
    req.user.totpPending = seal(secret);
    save();
    const label = encodeURIComponent(`El Medina Admin:${req.user.username}`);
    res.json({ secret: secret.match(/.{1,4}/g).join(' '), otpauth: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('El Medina Admin')}&algorithm=SHA1&digits=6&period=30` });
  });
  // Étape 2 : le premier code prouve que l'application est bien configurée ; codes de secours remis une seule fois.
  app.post('/api/admin/2fa/enable', limits.auth, ...admin, (req, res) => {
    const secret = req.user.totpPending ? unseal(req.user.totpPending) : null;
    if (!secret) return res.status(400).json({ error: 'Recommencez la configuration.' });
    const step = checkTotp(secret, req.body?.code);
    if (step < 0) return res.status(400).json({ error: 'Code incorrect : vérifiez l’heure de votre téléphone et réessayez.' });
    const { codes, hashes } = newBackupCodes();
    req.user.totp = { enabled: true, secret: seal(secret), lastStep: step, backup: hashes, since: new Date().toISOString() };
    delete req.user.totpPending;
    // Les autres sessions admin ouvertes sont fermées ; celle-ci continue.
    req.user.tv = (req.user.tv || 0) + 1;
    issue(res, req.user);
    audit(req, '2fa_on', { user: req.user });
    res.json({ ok: true, backupCodes: codes });
  });
  app.post('/api/admin/2fa/disable', limits.auth, ...admin, (req, res) => {
    if (!req.user.totp?.enabled) return res.json({ ok: true });
    if (!checkPassword(req)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
    if (!secondFactor(req.user, typeof req.body?.code === 'string' ? req.body.code : '')) return res.status(400).json({ error: 'Code de vérification incorrect' });
    delete req.user.totp;
    save();
    audit(req, '2fa_off', { user: req.user });
    res.json({ ok: true });
  });
  app.post('/api/admin/2fa/backup', limits.auth, ...admin, (req, res) => {
    if (!req.user.totp?.enabled) return res.status(400).json({ error: 'La double authentification n’est pas activée.' });
    if (!checkPassword(req)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
    const { codes, hashes } = newBackupCodes();
    req.user.totp.backup = hashes;
    save();
    audit(req, 'backup_codes_new', { user: req.user });
    res.json({ ok: true, backupCodes: codes });
  });
  // Ferme toutes les autres sessions (site et admin) : ordinateur oublié, téléphone perdu…
  app.post('/api/admin/sessions/revoke', limits.auth, ...admin, (req, res) => {
    req.user.tv = (req.user.tv || 0) + 1;
    issue(res, req.user);
    save();
    audit(req, 'sessions_revoked', { user: req.user });
    res.json({ ok: true });
  });

  app.get('/api/admin/me', ...admin, (req, res) => res.json({ ...publicUser(req.user), lastAdminLogin: req.user.lastAdminLogin }));
  const find = (col, id) => db()[col].find((x) => x.id === Number(id));
  const remove = (col, id) => {
    const list = db()[col];
    const i = list.findIndex((x) => x.id === Number(id));
    if (i < 0) return false;
    list.splice(i, 1);
    save();
    return true;
  };
  const userName = (id) => db().users.find((u) => u.id === id)?.name || '—';

  /* ---------- tableau de bord ---------- */
  app.get('/api/admin/stats', ...admin, (_req, res) => {
    const d = db();
    const byStatus = (list) => STATUSES.reduce((o, s) => ({ ...o, [s]: list.filter((x) => (x.status || 'online') === s).length }), {});
    const since = Date.now() - 7 * 86400000;
    res.json({
      annonces: { total: d.annonces.length, ...byStatus(d.annonces), week: d.annonces.filter((a) => Date.parse(a.createdAt) > since).length },
      services: { total: d.services.length, ...byStatus(d.services) },
      users: { total: d.users.length, blocked: d.users.filter((u) => u.blocked).length, week: d.users.filter((u) => Date.parse(u.createdAt) > since).length },
      agences: d.agences.length,
      contacts: { total: d.contacts.length, unread: d.contacts.filter((c) => !c.read).length },
      newsletter: d.newsletter.length,
      alerts: d.alerts.length,
      messages: chatItems(d).length,
      views: d.annonces.reduce((s, a) => s + (a.views || 0), 0),
      byCategory: CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, count: d.annonces.filter((a) => a.category === c.slug).length })),
      latest: d.annonces.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map((a) => ({ ...withMeta(a), ownerName: userName(a.ownerId) })),
      settings: d.settings,
    });
  });

  /* ---------- statistiques détaillées ---------- */
  app.get('/api/admin/stats/details', ...admin, (req, res) => {
    const d = db();
    const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const DAY = 86400000;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = today.getTime() - (days - 1) * DAY;
    const prevStart = start - days * DAY;
    const t = (x) => Date.parse(x.createdAt) || 0;
    const inRange = (list, a, b) => list.filter((x) => t(x) >= a && t(x) < b);
    const end = today.getTime() + DAY;
    const step = days > 90 ? 7 : 1; // au-delà de 90 j : points hebdomadaires
    const buckets = [];
    for (let at = start; at < end; at += step * DAY) buckets.push(at);
    const series = (list) => buckets.map((at) => ({ date: new Date(at).toISOString().slice(0, 10), value: list.filter((x) => t(x) >= at && t(x) < at + step * DAY).length }));
    const msgs = [...chatItems(d), ...d.contacts];
    const count = (list, key, labels) => {
      const m = {};
      list.forEach((x) => { const k = key(x) || 'Autre'; m[k] = (m[k] || 0) + 1; });
      return Object.entries(m).map(([k, v]) => ({ key: k, label: labels?.[k] || k, count: v })).sort((a, b) => b.count - a.count);
    };
    const DEALS = { vente: 'Vente', location: 'Location', emploi: 'Emploi', service: 'Service' };
    const STAT = { online: 'En ligne', pending: 'En attente', rejected: 'Refusées' };
    res.json({
      days, step,
      totals: {
        annonces: { now: inRange(d.annonces, start, end).length, prev: inRange(d.annonces, prevStart, start).length },
        users: { now: inRange(d.users, start, end).length, prev: inRange(d.users, prevStart, start).length },
        messages: { now: inRange(msgs, start, end).length, prev: inRange(msgs, prevStart, start).length },
        services: { now: inRange(d.services, start, end).length, prev: inRange(d.services, prevStart, start).length },
      },
      series: { annonces: series(d.annonces), users: series(d.users), messages: series(msgs) },
      byCategory: CATEGORIES.map((c) => ({ key: c.slug, label: c.name, count: d.annonces.filter((a) => a.category === c.slug).length })).sort((a, b) => b.count - a.count),
      byWilaya: count(d.annonces, (a) => a.wilaya).slice(0, 10),
      byStatus: ['online', 'pending', 'rejected'].map((k) => ({ key: k, label: STAT[k], count: d.annonces.filter((a) => (a.status || 'online') === k).length })),
      byDeal: count(d.annonces, (a) => a.deal || 'vente', DEALS),
      servicesByType: SERVICE_TYPES.map((x) => ({ key: x.slug, label: x.name, count: d.services.filter((s) => s.type === x.slug).length })).sort((a, b) => b.count - a.count),
      contactsBySubject: count(d.contacts, (c) => c.subject),
      usersByType: count(d.users, (u) => (u.role === 'admin' ? 'Administrateur' : u.type || 'Particulier')),
      topViewed: d.annonces.slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5).map((a) => ({ id: a.id, title: a.title, views: a.views || 0, category: CATEGORIES.find((c) => c.slug === a.category)?.name || a.category })),
      engagement: {
        views: d.annonces.reduce((s, a) => s + (a.views || 0), 0),
        favorites: d.users.reduce((s, u) => s + (u.favorites?.length || 0), 0),
        newsletter: d.newsletter.length,
        alerts: d.alerts.length,
      },
    });
  });

  /* ---------- annonces ---------- */
  app.get('/api/admin/annonces', ...admin, (req, res) => {
    const { q, status, category } = req.query;
    let list = db().annonces.slice();
    if (status) list = list.filter((a) => (a.status || 'online') === status);
    if (category) list = list.filter((a) => a.category === category);
    if (q) list = list.filter((a) => norm(a.title + ' ' + a.city + ' ' + userName(a.ownerId)).includes(norm(q)));
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json(list.map((a) => ({ ...withMeta(a), ownerName: userName(a.ownerId) })));
  });
  app.patch('/api/admin/annonces/:id', ...admin, (req, res) => {
    const a = find('annonces', req.params.id);
    if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
    const { status, badge, agenceId, featured } = req.body || {};
    if (status !== undefined) {
      if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Statut invalide' });
      const was = a.status || 'online';
      a.status = status;
      if (was !== status && status === 'online') {
        notify(a.ownerId, { type: 'approved', title: 'Votre annonce est en ligne', body: `« ${a.title} » a été validée par notre équipe.`, link: `/annonces/${a.id}` });
        if (was === 'pending') onOnline(a);
      }
      if (was !== status && status === 'rejected') notify(a.ownerId, { type: 'rejected', title: 'Votre annonce a été refusée', body: `« ${a.title} » ne respecte pas nos règles de publication. Modifiez-la ou contactez-nous.`, link: '/mon-compte?tab=annonces' });
    }
    if (badge !== undefined) { if (!BADGES.includes(badge)) return res.status(400).json({ error: 'Badge invalide' }); a.badge = badge || undefined; }
    if (agenceId !== undefined) a.agenceId = agenceId ? Number(agenceId) : undefined;
    if (featured !== undefined) {
      a.featured = !!featured;
      if (!a.featured && a.badge === 'une') a.badge = undefined; // « À la une » vaut aussi « en vedette »
      if (a.featured) notify(a.ownerId, { type: 'approved', title: 'Votre annonce est en vedette', body: `« ${a.title} » apparaît maintenant parmi les annonces en vedette.`, link: `/annonces/${a.id}` });
    }
    save();
    res.json(withMeta(a));
  });
  app.delete('/api/admin/annonces/:id', ...admin, (req, res) => (remove('annonces', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Annonce introuvable' })));

  /* ---------- utilisateurs ---------- */
  app.get('/api/admin/users', ...admin, (req, res) => {
    const { q } = req.query;
    let list = db().users.slice();
    if (q) list = list.filter((u) => norm(`${u.username} ${u.name} ${u.email} ${u.phone}`).includes(norm(q)));
    res.json(list.map((u) => ({ ...publicUser(u), annonces: db().annonces.filter((a) => a.ownerId === u.id).length })));
  });
  app.patch('/api/admin/users/:id', ...admin, (req, res) => {
    const u = find('users', req.params.id);
    if (!u) return res.status(404).json({ error: 'Utilisateur introuvable' });
    const { blocked, role, type } = req.body || {};
    if (u.id === req.user.id && (blocked || role === 'user')) return res.status(400).json({ error: 'Vous ne pouvez pas bloquer ou rétrograder votre propre compte' });
    if (role !== undefined && !['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Rôle invalide' });
    if (blocked !== undefined && !!blocked !== !!u.blocked) { u.blocked = !!blocked; audit(req, 'user_blocked', { user: req.user, detail: `${u.blocked ? 'Suspension' : 'Réactivation'} de @${u.username}` }); }
    if (role !== undefined && role !== (u.role || 'user')) { u.role = role; audit(req, 'user_role', { user: req.user, detail: `@${u.username} ${role === 'admin' ? 'nommé administrateur' : 'n’est plus administrateur'}` }); }
    if (type !== undefined) { if (!['Particulier', 'Professionnel'].includes(type)) return res.status(400).json({ error: 'Type invalide' }); u.type = type; }
    save();
    res.json(publicUser(u));
  });
  app.delete('/api/admin/users/:id', ...admin, (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte' });
    const target = find('users', id);
    if (!remove('users', id)) return res.status(404).json({ error: 'Utilisateur introuvable' });
    audit(req, 'user_deleted', { user: req.user, detail: `Compte @${target?.username} (${target?.email}) supprimé` });
    const d = db();
    d.annonces = d.annonces.filter((a) => a.ownerId !== id);
    d.services = d.services.filter((s) => s.ownerId !== id);
    d.notifications = d.notifications.filter((n) => n.userId !== id);
    d.reviews = (d.reviews || []).filter((r) => r.userId !== id && r.sellerId !== id);
    d.conversations = d.conversations.filter((c) => !c.userIds.includes(id));
    save();
    res.json({ ok: true });
  });

  /* ---------- agences ---------- */
  const readAgence = (b) => ({
    name: String(b.name || '').trim(),
    sector: String(b.sector || '').trim(),
    city: String(b.city || '').trim(),
    verified: b.verified === true || b.verified === 'true' || b.verified === 'on',
  });
  app.post('/api/admin/agences', ...admin, upload.single('image'), (req, res) => {
    const data = readAgence(req.body);
    if (!data.name) return res.status(400).json({ error: 'Le nom est obligatoire' });
    const ag = { id: nextId('agences'), ...data, image: req.file ? '/uploads/' + req.file.filename : '/images/placeholder.svg' };
    db().agences.push(ag);
    save();
    res.status(201).json(ag);
  });
  app.put('/api/admin/agences/:id', ...admin, upload.single('image'), (req, res) => {
    const ag = find('agences', req.params.id);
    if (!ag) return res.status(404).json({ error: 'Agence introuvable' });
    const data = readAgence({ ...ag, ...req.body });
    if (!data.name) return res.status(400).json({ error: 'Le nom est obligatoire' });
    Object.assign(ag, data);
    if (req.file) ag.image = '/uploads/' + req.file.filename;
    save();
    res.json(ag);
  });
  app.delete('/api/admin/agences/:id', ...admin, (req, res) => {
    if (!remove('agences', req.params.id)) return res.status(404).json({ error: 'Agence introuvable' });
    db().annonces.forEach((a) => { if (a.agenceId === Number(req.params.id)) delete a.agenceId; });
    save();
    res.json({ ok: true });
  });

  /* ---------- services ---------- */
  app.get('/api/admin/services', ...admin, (_req, res) => {
    res.json(db().services.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => ({ ...s, status: s.status || 'online', typeName: SERVICE_TYPES.find((t) => t.slug === s.type)?.name, ownerName: userName(s.ownerId) })));
  });
  app.patch('/api/admin/services/:id', ...admin, (req, res) => {
    const s = find('services', req.params.id);
    if (!s) return res.status(404).json({ error: 'Service introuvable' });
    if (!STATUSES.includes(req.body?.status)) return res.status(400).json({ error: 'Statut invalide' });
    const was = s.status || 'online';
    s.status = req.body.status;
    if (was !== s.status && s.status === 'online') notify(s.ownerId, { type: 'approved', title: 'Votre service est en ligne', body: `« ${s.title} » est maintenant visible dans l’annuaire.`, link: '/services' });
    if (was !== s.status && s.status === 'rejected') notify(s.ownerId, { type: 'rejected', title: 'Votre service a été refusé', body: `« ${s.title} » n’a pas été validé. Contactez-nous pour plus d’informations.`, link: '/mon-compte?tab=services' });
    save();
    res.json(s);
  });
  app.delete('/api/admin/services/:id', ...admin, (req, res) => (remove('services', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Service introuvable' })));

  /* ---------- messages de contact ---------- */
  app.get('/api/admin/contacts', ...admin, (_req, res) => res.json(db().contacts.slice().reverse()));
  app.patch('/api/admin/contacts/:id', ...admin, (req, res) => {
    const c = find('contacts', req.params.id);
    if (!c) return res.status(404).json({ error: 'Message introuvable' });
    c.read = req.body?.read !== false;
    save();
    res.json(c);
  });
  app.delete('/api/admin/contacts/:id', ...admin, (req, res) => (remove('contacts', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Message introuvable' })));

  /* ---------- newsletter & alertes ---------- */
  app.get('/api/admin/newsletter', ...admin, (_req, res) => res.json(db().newsletter.slice().reverse()));
  app.delete('/api/admin/newsletter/:id', ...admin, (req, res) => (remove('newsletter', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Introuvable' })));
  app.get('/api/admin/alerts', ...admin, (_req, res) => res.json(db().alerts.slice().reverse()));
  app.delete('/api/admin/alerts/:id', ...admin, (req, res) => (remove('alerts', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Introuvable' })));

  /* ---------- FAQ ---------- */
  const FAQ_CATS = ['publier', 'acheter', 'securite', 'pro', 'compte'];
  const readFaq = (b) => ({ cat: b.cat, q: String(b.q || '').trim(), a: String(b.a || '').trim() });
  app.post('/api/admin/faq', ...admin, (req, res) => {
    const f = readFaq(req.body || {});
    if (!f.q || !f.a || !FAQ_CATS.includes(f.cat)) return res.status(400).json({ error: 'Question, réponse et rubrique sont obligatoires' });
    const item = { id: nextId('faq'), ...f };
    db().faq.push(item);
    save();
    res.status(201).json(item);
  });
  app.put('/api/admin/faq/:id', ...admin, (req, res) => {
    const item = find('faq', req.params.id);
    if (!item) return res.status(404).json({ error: 'Question introuvable' });
    const f = readFaq({ ...item, ...req.body });
    if (!f.q || !f.a || !FAQ_CATS.includes(f.cat)) return res.status(400).json({ error: 'Question, réponse et rubrique sont obligatoires' });
    Object.assign(item, f);
    save();
    res.json(item);
  });
  app.delete('/api/admin/faq/:id', ...admin, (req, res) => (remove('faq', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Question introuvable' })));

  /* ---------- paramètres ---------- */
  app.get('/api/admin/settings', ...admin, (_req, res) => res.json(db().settings));
  app.put('/api/admin/settings', ...admin, (req, res) => {
    const d = db();
    d.settings = { ...d.settings, moderation: !!req.body?.moderation };
    save();
    res.json(d.settings);
  });
  app.put('/api/admin/password', limits.auth, ...admin, (req, res) => {
    const current = typeof req.body?.current === 'string' ? req.body.current.slice(0, 128) : '';
    const next = typeof req.body?.next === 'string' ? req.body.next : '';
    if (!bcrypt.compareSync(current, req.user.passwordHash)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
    // Compte administrateur : 10 caractères minimum.
    if (next.length < 10 || next.length > 128) return res.status(400).json({ error: 'Le nouveau mot de passe doit faire au moins 10 caractères' });
    const weak = weakPassword(next, req.user);
    if (weak) return res.status(400).json({ error: weak });
    if (bcrypt.compareSync(next, req.user.passwordHash)) return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l’actuel' });
    req.user.passwordHash = bcrypt.hashSync(next, 12);
    req.user.passwordChangedAt = new Date().toISOString();
    delete req.user.noPassword;
    // Les autres sessions (site et admin) sont fermées ; la session admin en cours reçoit un nouveau cookie.
    req.user.tv = (req.user.tv || 0) + 1;
    issue(res, req.user);
    audit(req, 'password_change', { user: req.user });
    notify(req.user.id, { type: 'security', title: 'Mot de passe administrateur modifié', body: 'Si vous n’êtes pas à l’origine de ce changement, contactez immédiatement un autre administrateur.', link: '/admin?tab=securite' });
    res.json({ ok: true });
  });
}
