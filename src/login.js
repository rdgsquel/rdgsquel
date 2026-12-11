import { rmSync } from 'node:fs';

export const AUTH_DIR = 'auth_info';

/** Desconecta o número atual (se der) e apaga o login, para o bot pedir um QR novo ao religar. */
export async function resetLogin(logout, dir = AUTH_DIR, wait = 5000) {
  const timeout = new Promise((resolve) => { setTimeout(resolve, wait); });
  // Sem internet ou já desconectado, o logout falha; o login é apagado do mesmo jeito.
  await Promise.race([Promise.resolve().then(logout).catch(() => {}), timeout]);
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
