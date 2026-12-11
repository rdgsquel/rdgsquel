export const UPDATE_CODE = 75; // código de saída que pede ao start.js para atualizar e ligar de novo

/** Enter atualiza, Esc fecha. Setas e outras teclas também começam com Esc, por isso a comparação exata. */
export function actionFor(key) {
  if (key === '\r' || key === '\n' || key === '\r\n') return 'update';
  if (key === '\x1b' || key === '\x03') return 'close'; // Esc ou Ctrl+C
  return null;
}

export function listenKeys(stdin = process.stdin, exit = process.exit) {
  if (!stdin.isTTY) return;
  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  stdin.on('data', (key) => {
    const action = actionFor(key);
    if (action === 'update') exit(UPDATE_CODE);
    if (action === 'close') exit(0);
  });
}
