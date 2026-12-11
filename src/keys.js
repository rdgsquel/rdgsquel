export const UPDATE_CODE = 75; // código de saída que pede ao start.js para atualizar e ligar de novo

/** Enter atualiza, Esc fecha, Q gera um QR novo. Setas e outras teclas também começam com Esc, por isso a comparação exata. */
export function actionFor(key) {
  if (key === '\r' || key === '\n' || key === '\r\n') return 'update';
  if (key === '\x1b' || key === '\x03') return 'close'; // Esc ou Ctrl+C
  if (key === 'q' || key === 'Q') return 'qr';
  return null;
}

/** @param {() => Promise<void>} newLogin apaga o login atual; depois o bot religa e mostra o QR */
export function listenKeys(stdin = process.stdin, exit = process.exit, newLogin = async () => {}) {
  if (!stdin.isTTY) return;
  let busy = false;
  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  stdin.on('data', async (key) => {
    const action = actionFor(key);
    if (action === 'close') exit(0);
    if (busy) return;
    if (action === 'update') exit(UPDATE_CODE);
    if (action !== 'qr') return;
    busy = true;
    console.log('[bot] gerando QR novo...');
    try {
      await newLogin();
      exit(UPDATE_CODE);
    } catch (e) {
      console.log(`[bot] não consegui apagar o login: ${e.message}`);
      busy = false;
    }
  });
}
