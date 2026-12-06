import { init, reset, close, storage } from './db.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* pas de .env */ }

await init();
const data = await reset();
console.log(`Base réinitialisée (${storage()}) : ${data.annonces.length} annonces, ${data.users.length} utilisateurs.`);
await close();
