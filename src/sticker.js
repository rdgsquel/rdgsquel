import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import webp from 'node-webpmux';

const run = promisify(execFile);
const LIMIT_STATIC = 100 * 1024; // limite do WhatsApp p/ figurinha estática
const LIMIT_ANIM = 500 * 1024; // limite p/ animada
const MAX_SECONDS = 30; // limite de som do WhatsApp

// Vídeo inteiro: para caber no limite, baixa a qualidade em vez de cortar o tempo. [fps, qualidade, nitidez]
const LADDER = [[15, 60, 512], [12, 40, 512], [10, 25, 512], [10, 20, 384], [8, 15, 320], [6, 10, 256], [5, 5, 192], [4, 1, 160]];

/** EXIF com nome do pacote/autor no formato que o WhatsApp lê. */
export function buildExif(pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': randomUUID(),
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: ['✨'],
  }));
  const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  head.writeUInt32LE(json.length, 14);
  return Buffer.concat([head, json]);
}

// Encaixa em 512x512 mantendo proporção, com bordas transparentes.
const filter = [
  'scale=512:512:force_original_aspect_ratio=decrease',
  'format=rgba',
  'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0',
].join(',');

async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', file]);
  const { streams = [], format = {} } = JSON.parse(stdout);
  return { hasAudio: streams.some((s) => s.codec_type === 'audio'), duration: Number(format.duration) || MAX_SECONDS };
}

/**
 * Converte imagem/vídeo/GIF em figurinha WebP.
 * @param {Buffer} input
 * @param {{animated: boolean, ext?: string, pack?: string, author?: string}} o
 * @returns {Promise<{sticker: Buffer, audio: Buffer|null, seconds: number}>} audio só existe se o vídeo tiver som
 */
export async function toSticker(input, o) {
  const { animated, ext = animated ? 'mp4' : 'png', pack = 'Figurinhas', author = 'bot' } = o;
  const dir = await mkdtemp(join(tmpdir(), 'stk-'));
  const inPath = join(dir, `in.${ext}`);
  const outPath = join(dir, 'out.webp');
  try {
    await writeFile(inPath, input);
    let out;
    let audio = null;
    let seconds = 0;
    if (!animated) {
      for (const q of [80, 55, 35]) {
        await run('ffmpeg', ['-y', '-i', inPath, '-vf', filter, '-frames:v', '1',
          '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q), outPath]);
        out = await readFile(outPath);
        if (out.length <= LIMIT_STATIC) break;
      }
    } else {
      const info = await probe(inPath);
      seconds = Math.min(MAX_SECONDS, info.duration);
      const start = seconds <= 5 ? 0 : seconds <= 8 ? 1 : seconds <= 15 ? 2 : 3;
      for (const [fps, q, size] of LADDER.slice(start)) {
        const vf = `fps=${fps},scale=${size}:${size}:force_original_aspect_ratio=decrease,${filter}`;
        await run('ffmpeg', ['-y', '-t', String(seconds), '-i', inPath, '-vf', vf, '-an',
          '-c:v', 'libwebp', '-loop', '0', '-q:v', String(q), '-fps_mode', 'passthrough', outPath]);
        out = await readFile(outPath);
        if (out.length <= LIMIT_ANIM) break;
      }
      if (out.length > LIMIT_ANIM) throw new Error('o vídeo é pesado demais para virar figurinha');
      if (info.hasAudio) {
        const audioPath = join(dir, 'out.ogg');
        await run('ffmpeg', ['-y', '-t', String(seconds), '-i', inPath, '-vn', '-ac', '1', '-ar', '48000',
          '-c:a', 'libopus', '-b:a', '48k', audioPath]);
        audio = await readFile(audioPath);
      }
    }
    const img = new webp.Image();
    await img.load(out);
    img.exif = buildExif(pack, author);
    return { sticker: await img.save(null), audio, seconds };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
