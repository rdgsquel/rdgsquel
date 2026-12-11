import { logout, startBot } from './bot.js';
import { listenKeys } from './keys.js';
import { resetLogin } from './login.js';

startBot().catch((err) => {
  console.error('[bot] erro fatal:', err);
  process.exit(1);
});

// Evita que um erro isolado derrube o bot.
process.on('unhandledRejection', (e) => console.error('[bot] erro:', e?.message || e));

listenKeys(process.stdin, process.exit, () => resetLogin(logout));
