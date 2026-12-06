// Messagerie entre membres + notifications.
// conversations : { id, kind: 'annonce'|'service', refId, subject, userIds: [propriétaire, autre|null],
//                   guest: {name,email}|null, items: [{id, from, body, at}], readAt: {uid: iso}, hiddenFor: [uid], createdAt, lastAt }
// notifications : { id, userId, type, title, body, link, key, count, read, createdAt }
import { db, save, nextId } from './db.js';

const MAX_ITEMS = 500;
const MAX_NOTIFS = 200;
const now = () => new Date().toISOString();

/* ---------------- notifications ---------------- */
/**
 * Envoie une notification. Avec `key`, une notification non lue de même clé est regroupée
 * (compteur + titre `titleMany(n)`) au lieu d'en créer une nouvelle.
 */
export function notify(userId, { type = 'system', title, titleMany, body = '', link = '', key } = {}) {
  if (!userId || !title) return;
  const list = db().notifications;
  const same = key && list.find((n) => n.userId === userId && n.key === key && !n.read);
  if (same) {
    same.count = (same.count || 1) + 1;
    same.title = titleMany ? titleMany(same.count) : title;
    same.body = body || same.body;
    same.createdAt = now();
  } else {
    list.push({ id: nextId('notifications'), userId, type, title, body: String(body).slice(0, 300), link, key, count: 1, read: false, createdAt: now() });
    const mine = list.filter((n) => n.userId === userId);
    if (mine.length > MAX_NOTIFS) {
      const drop = new Set(mine.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, mine.length - MAX_NOTIFS).map((n) => n.id));
      db().notifications = list.filter((n) => !drop.has(n.id));
    }
  }
  save();
}
export const notifyAdmins = (data) => db().users.filter((u) => u.role === 'admin' && !u.blocked).forEach((u) => notify(u.id, data));

/* ---------------- conversations ---------------- */
const unreadFor = (c, uid) => c.items.filter((m) => m.from !== uid && m.at > (c.readAt?.[uid] || '')).length;
const linkOf = (c) => (c.kind === 'annonce' ? `/annonces/${c.refId}` : '/services');

function summary(c, uid) {
  const d = db();
  const otherId = c.userIds.find((x) => x && x !== uid);
  const other = otherId && d.users.find((u) => u.id === otherId);
  const last = c.items[c.items.length - 1];
  const ref = c.kind === 'annonce' ? d.annonces.find((a) => a.id === c.refId) : d.services.find((s) => s.id === c.refId);
  return {
    id: c.id,
    kind: c.kind,
    subject: c.subject,
    link: linkOf(c),
    image: (c.kind === 'annonce' ? ref?.images?.[0] : ref?.image) || null,
    other: other ? { id: other.id, name: other.name, type: other.type } : c.guest ? { name: c.guest.name, email: c.guest.email, guest: true } : { name: 'Utilisateur supprimé', deleted: true },
    iAmOwner: c.userIds[0] === uid,
    last: last ? { body: last.body.slice(0, 140), at: last.at, mine: last.from === uid } : null,
    unread: unreadFor(c, uid),
    lastAt: c.lastAt,
  };
}

export const unreadMessages = (uid) => db().conversations.filter((c) => c.userIds.includes(uid) && !c.hiddenFor?.includes(uid)).reduce((n, c) => n + unreadFor(c, uid), 0);
export const myConversations = (uid) => db().conversations
  .filter((c) => c.userIds.includes(uid) && !c.hiddenFor?.includes(uid))
  .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
  .map((c) => summary(c, uid));

function push(c, from, body) {
  const at = now();
  c.items.push({ id: (c.items[c.items.length - 1]?.id || 0) + 1, from, body, at });
  if (c.items.length > MAX_ITEMS) c.items.splice(0, c.items.length - MAX_ITEMS);
  c.lastAt = at;
  c.hiddenFor = [];
  if (from) c.readAt = { ...c.readAt, [from]: at };
}

function notifyMessage(c, toId, fromName, body) {
  notify(toId, {
    type: 'message',
    key: `conv-${c.id}`,
    title: `Nouveau message de ${fromName}`,
    titleMany: (n) => `${n} nouveaux messages de ${fromName}`,
    body: `${c.subject} — ${body.slice(0, 120)}`,
    link: `/mon-compte?tab=messages&c=${c.id}`,
  });
}

/** Premier contact depuis une annonce ou un service (membre connecté ou visiteur). Retourne la conversation. */
export function startConversation({ kind, ref, user, guest, body }) {
  const d = db();
  const ownerId = ref.ownerId;
  let c = user && d.conversations.find((x) => x.kind === kind && x.refId === ref.id && x.userIds[0] === ownerId && x.userIds[1] === user.id);
  if (!c) {
    c = { id: nextId('conversations'), kind, refId: ref.id, subject: ref.title, userIds: [ownerId, user?.id || null], guest: user ? null : guest, items: [], readAt: {}, hiddenFor: [], createdAt: now(), lastAt: now() };
    d.conversations.push(c);
  }
  push(c, user?.id || 0, body);
  notifyMessage(c, ownerId, user?.name || guest.name, body);
  save();
  return c;
}

/* ---------------- routes ---------------- */
export function registerInbox(app, { auth, str, limits }) {
  const mine = (req) => db().conversations.find((c) => c.id === Number(req.params.id) && c.userIds.includes(req.user.id));

  app.get('/api/me/summary', auth(), (req, res) => {
    res.json({ messages: unreadMessages(req.user.id), notifications: db().notifications.filter((n) => n.userId === req.user.id && !n.read).length });
  });

  /* conversations */
  app.get('/api/me/conversations', auth(), (req, res) => res.json(myConversations(req.user.id)));

  app.get('/api/me/conversations/:id', auth(), (req, res) => {
    const c = mine(req);
    if (!c) return res.status(404).json({ error: 'Conversation introuvable' });
    const uid = req.user.id;
    const names = Object.fromEntries(db().users.filter((u) => c.userIds.includes(u.id)).map((u) => [u.id, u.name]));
    if (unreadFor(c, uid)) {
      c.readAt = { ...c.readAt, [uid]: now() };
      db().notifications.forEach((n) => { if (n.userId === uid && n.key === `conv-${c.id}`) n.read = true; });
      save();
    }
    res.json({
      ...summary(c, uid),
      items: c.items.map((m) => ({ id: m.id, body: m.body, at: m.at, mine: m.from === uid, name: m.from ? names[m.from] || 'Utilisateur' : c.guest?.name })),
    });
  });

  app.post('/api/me/conversations/:id/messages', limits.chat, auth(), (req, res) => {
    const c = mine(req);
    if (!c) return res.status(404).json({ error: 'Conversation introuvable' });
    const body = str(req.body?.body, 2000);
    if (!body) return res.status(400).json({ error: 'Message vide' });
    const otherId = c.userIds.find((x) => x && x !== req.user.id);
    if (!otherId) return res.status(400).json({ error: c.guest ? 'Ce visiteur n’a pas de compte : répondez-lui par e-mail.' : 'Ce destinataire n’existe plus.' });
    push(c, req.user.id, body);
    notifyMessage(c, otherId, req.user.name, body);
    save();
    res.status(201).json({ ok: true });
  });

  app.post('/api/me/conversations/:id/read', auth(), (req, res) => {
    const c = mine(req);
    if (!c) return res.status(404).json({ error: 'Conversation introuvable' });
    // read:false → marque le dernier message reçu comme non lu
    if (req.body?.read === false) {
      const lastIn = [...c.items].reverse().find((m) => m.from !== req.user.id);
      c.readAt = { ...c.readAt, [req.user.id]: lastIn ? new Date(new Date(lastIn.at).getTime() - 1).toISOString() : '' };
    } else c.readAt = { ...c.readAt, [req.user.id]: now() };
    save();
    res.json({ ok: true });
  });

  app.delete('/api/me/conversations/:id', auth(), (req, res) => {
    const c = mine(req);
    if (!c) return res.status(404).json({ error: 'Conversation introuvable' });
    c.hiddenFor = [...new Set([...(c.hiddenFor || []), req.user.id])];
    const members = c.userIds.filter(Boolean);
    if (members.every((u) => c.hiddenFor.includes(u))) db().conversations = db().conversations.filter((x) => x !== c);
    save();
    res.json({ ok: true });
  });

  /* notifications */
  app.get('/api/me/notifications', auth(), (req, res) => {
    const list = db().notifications.filter((n) => n.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ items: list.slice(0, 100).map(({ key, userId, ...n }) => n), unread: list.filter((n) => !n.read).length });
  });
  app.post('/api/me/notifications/read', auth(), (req, res) => {
    const id = req.body?.id != null ? Number(req.body.id) : null;
    db().notifications.forEach((n) => { if (n.userId === req.user.id && (id == null || n.id === id)) n.read = req.body?.read !== false; });
    save();
    res.json({ ok: true });
  });
  app.delete('/api/me/notifications/:id', auth(), (req, res) => {
    const all = req.params.id === 'lues';
    db().notifications = db().notifications.filter((n) => !(n.userId === req.user.id && (all ? n.read : n.id === Number(req.params.id))));
    save();
    res.json({ ok: true });
  });
}
