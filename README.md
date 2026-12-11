# Bot de Figurinhas para WhatsApp

Mande **imagem, vídeo, GIF ou link** (X/Twitter, Instagram, TikTok, YouTube…) e o bot devolve a figurinha pronta.

## Requisitos
- Node.js 20+
- `ffmpeg` (com `ffprobe`, libwebp e libopus)
- `yt-dlp` (só para links que não sejam do X): `pip install yt-dlp`

## Como usar
```bash
npm install
cp .env.example .env     # ajuste o nome do grupo/pacote
npm start
```
1. Escaneie o QR: WhatsApp > **Aparelhos conectados** > Conectar aparelho.
2. Crie um grupo só com você chamado **Stickers** (ou o nome que pôs em `ALLOWED_GROUP_NAMES`).
3. Mande mídia ou link no grupo → ⏳ → figurinha → ✅.

`!id` em qualquer conversa mostra o JID dela (para usar em `ALLOWED_GROUPS`/`ALLOWED_USERS`).

Vídeo com som vira **figurinha com som**: ela chega muda e toca ao tocar no ícone de áudio (precisa do WhatsApp com essa função, que está sendo liberada aos poucos). O vídeo entra inteiro, até 30 segundos; quanto mais longo, menor a nitidez.

## Windows (atalhos)
- **Ligar bot.bat**: dois cliques para ligar (instala tudo na 1ª vez).
- **Atualizar bot.bat**: baixa a versão mais nova do GitHub (precisa do Git: `winget install Git.Git`). Mantém o login.
- Na janela do bot: **Enter** baixa a versão nova e liga de novo; **Q** (duas vezes) desconecta o número atual e gera um QR novo; **Esc** fecha.

## Observações
- Usa a biblioteca não oficial Baileys: use um número secundário se puder (risco de bloqueio).
- A sessão fica em `auth_info/` — não compartilhe. Para trocar de número, aperte **Q** duas vezes na janela do bot.
- Para ficar 24h no ar, rode num VPS/PC ligado (ex.: `pm2 start src/start.js`).
