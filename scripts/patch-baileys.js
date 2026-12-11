// O Baileys 7.2.0 ainda não reconhece a figurinha com som (audioStickerMessage) na hora de enviar:
// sem este ajuste ela sai identificada como texto e não chega. Roda sozinho antes de cada `npm start`.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const lib = fileURLToPath(new URL('../node_modules/@whiskeysockets/baileys/lib/', import.meta.url));
const patches = [
  ['Utils/messages.js',
    'message?.groupStatusMessageV2);',
    'message?.groupStatusMessageV2 ||\n            message?.audioStickerMessage);'],
  ['Socket/messages-send.js',
    ': (message.associatedChildMessage?.message ?? message));',
    ': (message.associatedChildMessage?.message ?? message.audioStickerMessage?.message ?? message));'],
];

for (const [file, from, to] of patches) {
  const code = readFileSync(lib + file, 'utf8');
  if (code.includes(to)) continue;
  if (code.split(from).length !== 2) {
    console.error(`[bot] não consegui ajustar o Baileys (${file}): figurinhas com som podem não chegar.`);
    continue;
  }
  writeFileSync(lib + file, code.replace(from, to));
}
