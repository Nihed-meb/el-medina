import {
  Car, Home, Shirt, Laptop, Briefcase, Wrench, ShoppingCart, PawPrint, Handshake, LayoutGrid,
  Brush, Video, Truck, BookOpen, PartyPopper,
} from 'lucide-react';

const MAP = {
  car: Car, home: Home, shirt: Shirt, laptop: Laptop, briefcase: Briefcase, wrench: Wrench,
  cart: ShoppingCart, paw: PawPrint, handshake: Handshake, grid: LayoutGrid,
  brush: Brush, video: Video, truck: Truck, book: BookOpen, party: PartyPopper,
};

export function CatIcon({ name, size = 22, ...rest }) {
  const I = MAP[name] || LayoutGrid;
  return <I size={size} strokeWidth={2.2} {...rest} />;
}

export function SocialIcon({ kind, size = 16 }) {
  const paths = {
    fb: <path d="M14 8h3V4h-3c-2.8 0-4 1.7-4 4.3V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.6-.6Z" fill="currentColor" />,
    ig: <g fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></g>,
    yt: <path d="M9 7v10l8-5-8-5Z" fill="currentColor" />,
    tt: <path d="M16 3c.3 2.2 1.7 3.7 4 4v3.2c-1.5 0-2.9-.4-4-1.1V15a6 6 0 1 1-6-6v3.3a2.7 2.7 0 1 0 2.7 2.7V3H16Z" fill="currentColor" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{paths[kind]}</svg>;
}
