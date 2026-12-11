import { createCipheriv, createHmac } from 'node:crypto';
import { getMediaKeys, prepareWAMessageMedia } from '@whiskeysockets/baileys';

const CHUNK = 64 * 1024;

/** Assinaturas de 10 bytes por bloco de 64 KB; sem elas o WhatsApp pode não tocar o som. */
export async function streamingSidecar(mediaKey, plain) {
  const { iv, cipherKey, macKey } = await getMediaKeys(mediaKey, 'audio');
  const sign = (buf) => createHmac('sha256', macKey).update(buf).digest().subarray(0, 10);
  const cipher = createCipheriv('aes-256-cbc', cipherKey, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const file = Buffer.concat([iv, enc, sign(Buffer.concat([iv, enc]))]);
  const parts = [];
  for (let i = 0; i < enc.length; i += CHUNK) parts.push(sign(file.subarray(i, i + CHUNK + 16)));
  return Buffer.concat(parts);
}

/** Monta a figurinha com o som embutido (toca ao tocar no ícone de áudio). */
export async function soundSticker({ sticker, audio, seconds }, upload) {
  const [{ stickerMessage }, { audioMessage }] = await Promise.all([
    prepareWAMessageMedia({ sticker, isAnimated: true }, { upload }),
    prepareWAMessageMedia({ audio, mimetype: 'audio/ogg; codecs=opus', seconds: Math.max(1, Math.floor(seconds)) }, { upload }),
  ]);
  delete audioMessage.ptt;
  audioMessage.streamingSidecar = await streamingSidecar(audioMessage.mediaKey, audio);
  Object.assign(stickerMessage, { isAnimated: true, isLottie: false, stickerSentTs: Date.now(), audioMessage });
  return { stickerMessage };
}
