import { SITE } from '@/lib/format';
import { SocialIcon } from './Icons';

export default function Socials({ label }) {
  const s = SITE.socials;
  return (
    <div className="socials">
      <span className="label">{label ?? 'Suivez-nous :'}</span>
      <a className="social fb" href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><SocialIcon kind="fb" /></a>
      <a className="social ig" href={s.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><SocialIcon kind="ig" /></a>
      <a className="social yt" href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube"><SocialIcon kind="yt" /></a>
      <a className="social tt" href={s.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok"><SocialIcon kind="tt" /></a>
    </div>
  );
}
