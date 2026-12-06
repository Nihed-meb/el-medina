// Charge server/.env (s'il existe) avant tout le reste.
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* pas de .env : valeurs par défaut */ }
