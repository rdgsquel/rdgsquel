import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import webp from 'node-webpmux';
import { actionFor, listenKeys, UPDATE_CODE } from '../src/keys.js';
import { createGate } from '../src/gate.js';
import { resetLogin } from '../src/login.js';
import { soundSticker } from '../src/sound.js';
import { buildExif, toSticker } from '../src/sticker.js';
import { findUrl } from '../src/links.js';

test('exif contém nome do pacote', () => {
  assert.match(buildExif('Pack', 'Eu').toString(), /"sticker-pack-name":"Pack"/);
});

test('findUrl acha o link', () => {
  assert.equal(findUrl('olha https://x.com/a/status/1?s=08 aqui'), 'https://x.com/a/status/1?s=08');
  assert.equal(findUrl('sem link'), null);
});

const dir = mkdtempSync(join(tmpdir(), 't-'));
const gen = (args, file) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, join(dir, file)]); return readFileSync(join(dir, file)); };

test('imagem vira webp 512x512 < 100KB', async () => {
  const { sticker: out } = await toSticker(gen(['-f', 'lavfi', '-i', 'testsrc=size=800x400', '-frames:v', '1'], 'a.png'), { animated: false, ext: 'png' });
  assert.equal(out.subarray(0, 4).toString(), 'RIFF');
  assert.ok(out.length <= 100 * 1024);
});

test('vídeo vira webp animado < 500KB', async () => {
  const { sticker: out, audio } = await toSticker(gen(['-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=30', '-t', '3', '-pix_fmt', 'yuv420p'], 'v.mp4'), { animated: true, ext: 'mp4' });
  assert.ok(out.includes(Buffer.from('ANIM')));
  assert.ok(out.length <= 500 * 1024);
  assert.equal(audio, null);
});

test('faixa de áudio muda não vira figurinha com som; som baixo vira', async () => {
  const make = (audio, file, mute) => toSticker(gen(['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15', '-f', 'lavfi', '-i', audio,
    '-t', '2', '-pix_fmt', 'yuv420p'], file), { animated: true, ext: 'mp4', mute });
  assert.equal((await make('anullsrc=r=44100:cl=stereo', 'mudo.mp4')).audio, null);
  assert.equal((await make('anoisesrc=a=0.0005', 'chiado.mp4')).audio, null);
  assert.ok((await make('sine=f=600,volume=-15dB', 'baixo.mp4')).audio);
  assert.equal((await make('sine=f=600', 'gif.mp4', true)).audio, null); // enviado como GIF
});

test('vídeo longo com som mantém a duração inteira e o som', async () => {
  const out = await toSticker(gen(['-f', 'lavfi', '-i', 'mandelbrot=size=640x360:rate=30', '-f', 'lavfi', '-i', 'sine=f=600',
    '-t', '12', '-pix_fmt', 'yuv420p'], 's.mp4'), { animated: true, ext: 'mp4' });
  const img = new webp.Image();
  await img.load(out.sticker);
  const ms = img.frames.reduce((t, f) => t + f.delay, 0);
  assert.ok(Math.abs(ms - 12000) < 300, `durou ${ms} ms`);
  assert.ok(out.sticker.length <= 500 * 1024);
  assert.equal(out.audio.subarray(0, 4).toString(), 'OggS');

  const { stickerMessage } = await soundSticker(out, async () => ({ mediaUrl: 'https://x/y', directPath: '/y' }));
  const quoted = { key: { remoteJid: '1@g.us', id: 'ABC', participant: '3@lid' }, message: { conversation: 'oi' } };
  const { message } = generateWAMessageFromContent('1@g.us', { stickerMessage }, { userJid: '2@s.whatsapp.net', quoted });
  const sent = proto.Message.decode(proto.Message.encode(
    proto.Message.create({ audioStickerMessage: { message } })).finish()).audioStickerMessage.message.stickerMessage;
  assert.equal(sent.contextInfo.stanzaId, 'ABC');
  assert.equal(sent.audioMessage.seconds, 12);
  assert.equal(sent.audioMessage.streamingSidecar.length, 10 * Math.ceil(out.audio.length / 65536));
});

test('ajuste do Baileys reconhece figurinha com som', () => {
  execFileSync(process.execPath, ['scripts/patch-baileys.js']);
  const code = "import('@whiskeysockets/baileys').then((b) => console.log(Object.keys(b.normalizeMessageContent({ audioStickerMessage: { message: { stickerMessage: {} } } }))[0]))";
  assert.equal(execFileSync(process.execPath, ['-e', code]).toString().trim(), 'stickerMessage');
  assert.match(readFileSync('node_modules/@whiskeysockets/baileys/lib/Socket/messages-send.js', 'utf8'), /message\.audioStickerMessage\?\.message/);
});

test('cada pedido é atendido uma vez só, e os antigos são ignorados', () => {
  const gate = createGate(1000);
  const msg = (id, messageTimestamp) => ({ key: { remoteJid: 'g', id }, messageTimestamp });
  assert.equal(gate.accept(msg('novo', 1005)), true);
  assert.equal(gate.accept(msg('novo', 1005)), false);
  assert.equal(gate.accept(msg('antigo', 500)), false);
  gate.skip(msg('atrasado', 500));
  assert.equal(gate.accept(msg('atrasado', 1010)), false);
});

test('Enter atualiza, Esc fecha e as outras teclas não fazem nada', () => {
  assert.equal(actionFor('\r'), 'update');
  assert.equal(actionFor('\x1b'), 'close');
  for (const key of ['\x1b[A', 'a', ' ']) assert.equal(actionFor(key), null);
  const stdin = Object.assign(new EventEmitter(), { isTTY: true, setRawMode() {}, setEncoding() {} });
  const codes = [];
  listenKeys(stdin, (c) => codes.push(c));
  stdin.emit('data', '\r');
  stdin.emit('data', '\x1b');
  assert.deepEqual(codes, [UPDATE_CODE, 0]);
});

test('Q só gera QR novo na segunda vez', async () => {
  const stdin = Object.assign(new EventEmitter(), { isTTY: true, setRawMode() {}, setEncoding() {} });
  const codes = [];
  let resets = 0;
  listenKeys(stdin, (c) => codes.push(c), async () => { resets += 1; });
  stdin.emit('data', 'q');
  await new Promise(setImmediate);
  assert.deepEqual([resets, codes], [0, []]);
  stdin.emit('data', 'Q');
  stdin.emit('data', 'Q');
  await new Promise(setImmediate);
  assert.deepEqual([resets, codes], [1, [UPDATE_CODE]]);
});

test('login é apagado mesmo se desconectar falhar ou travar', async () => {
  for (const logout of [async () => {}, async () => { throw new Error('sem internet'); }, () => new Promise(() => {})]) {
    const auth = mkdtempSync(join(tmpdir(), 'auth-'));
    writeFileSync(join(auth, 'creds.json'), '{}');
    await resetLogin(logout, auth, 100);
    assert.equal(existsSync(auth), false);
  }
});
