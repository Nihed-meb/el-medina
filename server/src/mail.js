// Envoi d'e-mails (code OTP d'inscription) via l'API HTTP de Brevo : aucune dépendance à installer.
// Variables (server/.env en local, réglages Vercel en ligne) :
//   BREVO_API_KEY   clé API Brevo (Paramètres › SMTP & API)
//   MAIL_FROM       adresse d'expédition validée chez Brevo (ex. no-reply@elmedina.net)
//   MAIL_FROM_NAME  nom affiché (facultatif, « El Medina » par défaut)
//   OTP_DEV=1       développement uniquement : le code est écrit dans la console au lieu d'être envoyé
// Sans clé ni OTP_DEV, l'inscription reste directe (pas de code), comme avant.

const KEY = () => (process.env.BREVO_API_KEY || '').trim();
const FROM = () => (process.env.MAIL_FROM || '').trim();
const DEV = () => process.env.OTP_DEV === '1' && !process.env.VERCEL;

export const mailEnabled = () => DEV() || (!!KEY() && !!FROM());

const T = {
  fr: {
    subject: (c) => `${c} est votre code El Medina`,
    hello: (n) => `Bonjour ${n},`,
    intro: 'Voici votre code pour confirmer votre adresse e-mail et créer votre compte El Medina :',
    valid: 'Ce code est valable 10 minutes.',
    ignore: 'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.',
  },
  en: {
    subject: (c) => `${c} is your El Medina code`,
    hello: (n) => `Hello ${n},`,
    intro: 'Here is your code to confirm your email address and create your El Medina account:',
    valid: 'This code is valid for 10 minutes.',
    ignore: 'If you did not request this, simply ignore this email.',
  },
  ar: {
    subject: (c) => `${c} هو رمز التحقق الخاص بك في المدينة`,
    hello: (n) => `مرحبًا ${n}،`,
    intro: 'هذا هو رمزك لتأكيد بريدك الإلكتروني وإنشاء حسابك في المدينة:',
    valid: 'هذا الرمز صالح لمدة 10 دقائق.',
    ignore: 'إذا لم تطلب ذلك، تجاهل هذه الرسالة ببساطة.',
  },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Envoie le code d'inscription. Lève une erreur si l'envoi échoue. */
export async function sendOtpMail({ to, name, code, lang = 'fr' }) {
  const t = T[lang] || T.fr;
  if (DEV()) {
    console.log(`[OTP_DEV] code pour ${to} : ${code}`);
    return;
  }
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const html = `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#0b1f4d">
<div style="max-width:480px;margin:24px auto;background:#fff;border-radius:16px;padding:28px;text-align:${dir === 'rtl' ? 'right' : 'left'}">
<div style="font-size:22px;font-weight:800;margin-bottom:18px">El <span style="color:#f5b400">Medina</span></div>
<p style="margin:0 0 10px">${esc(t.hello(name))}</p>
<p style="margin:0 0 18px">${esc(t.intro)}</p>
<div dir="ltr" style="font-size:34px;font-weight:800;letter-spacing:10px;text-align:center;background:#fff7d6;border-radius:12px;padding:16px 0;margin-bottom:18px">${code}</div>
<p style="margin:0 0 8px;color:#475467">${esc(t.valid)}</p>
<p style="margin:0;color:#98a2b3;font-size:13px">${esc(t.ignore)}</p>
</div></body></html>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': KEY(), 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: FROM(), name: (process.env.MAIL_FROM_NAME || 'El Medina').trim() },
      to: [{ email: to, name }],
      subject: t.subject(code),
      htmlContent: html,
      textContent: `${t.hello(name)}\n\n${t.intro}\n\n${code}\n\n${t.valid}\n${t.ignore}`,
    }),
  });
  if (!r.ok) {
    console.error('Envoi e-mail Brevo échoué :', r.status, (await r.text().catch(() => '')).slice(0, 300));
    throw new Error('mail');
  }
}
