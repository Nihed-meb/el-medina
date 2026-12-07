// Envoi du code OTP d'inscription par SMS, via l'API HTTP de Twilio (aucune dépendance à installer).
// Variables (server/.env en local, réglages Vercel en ligne) :
//   TWILIO_ACCOUNT_SID  identifiant du compte (commence par AC…)
//   TWILIO_AUTH_TOKEN   jeton secret du compte
//   TWILIO_FROM         numéro expéditeur Twilio (+1…) ou service de messagerie (MG…)
//   OTP_DEV=1           développement uniquement : le code est écrit dans la console au lieu d'être envoyé
// Sans ces trois valeurs (ni OTP_DEV), l'inscription reste directe (pas de code), comme avant.

const SID = () => (process.env.TWILIO_ACCOUNT_SID || '').trim();
const TOKEN = () => (process.env.TWILIO_AUTH_TOKEN || '').trim();
const FROM = () => (process.env.TWILIO_FROM || '').trim();
const DEV = () => process.env.OTP_DEV === '1' && !process.env.VERCEL;

export const smsEnabled = () => DEV() || (!!SID() && !!TOKEN() && !!FROM());

/**
 * Numéro mobile algérien → format international +2135XXXXXXXX (ou null s'il n'est pas valide).
 * Accepte « 0551 23 45 67 », « +213 551234567 », « 00213551234567 », « 551234567 ».
 */
export function dzMobile(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+213')) d = d.slice(4);
  else if (d.startsWith('00213')) d = d.slice(5);
  else if (d.startsWith('213') && d.length === 12) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[567]\d{8}$/.test(d) ? `+213${d}` : null;
}

/** « +213551234567 » → « +213 5•• •• •• 67 » (affichage sans révéler le numéro entier). */
export const maskPhone = (e164) => `+213 ${e164.slice(4, 5)}•• •• •• ${e164.slice(-2)}`;

const TEXT = {
  fr: (c) => `El Medina : votre code de vérification est ${c}. Il est valable 10 minutes. Ne le communiquez à personne.`,
  en: (c) => `El Medina: your verification code is ${c}. It is valid for 10 minutes. Do not share it with anyone.`,
  ar: (c) => `المدينة: رمز التحقق الخاص بك هو ${c}. صالح لمدة 10 دقائق. لا تشاركه مع أي أحد.`,
};

/** Envoie le code par SMS. Lève une erreur si l'envoi échoue. */
export async function sendOtpSms({ to, code, lang = 'fr' }) {
  const body = (TEXT[lang] || TEXT.fr)(code);
  if (DEV()) {
    console.log(`[OTP_DEV] SMS pour ${to} : ${body}`);
    return;
  }
  const params = new URLSearchParams({ To: to, Body: body });
  params.set(FROM().startsWith('MG') ? 'MessagingServiceSid' : 'From', FROM());
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(SID())}/Messages.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${SID()}:${TOKEN()}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  if (!r.ok) {
    console.error('Envoi SMS Twilio échoué :', r.status, (await r.text().catch(() => '')).slice(0, 300));
    throw new Error('sms');
  }
}
