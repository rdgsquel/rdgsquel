const TOLERANCE = 30; // segundos de folga para diferença de relógio

/**
 * Decide se um pedido deve ser atendido: uma vez só, e nunca os feitos com o bot desligado.
 * O WhatsApp pode reenviar mensagens antigas ou repetidas quando o bot liga.
 */
export function createGate(startedAt = Math.floor(Date.now() / 1000)) {
  const seen = new Set();
  const idOf = (msg) => `${msg.key?.remoteJid}|${msg.key?.id}`;
  return {
    /** Mensagem entregue como atrasada: ignora também se ela for reenviada depois. */
    skip: (msg) => { seen.add(idOf(msg)); },
    accept(msg) {
      const id = idOf(msg);
      if (seen.has(id)) return false;
      seen.add(id);
      const sentAt = Number(msg.messageTimestamp);
      return !sentAt || sentAt >= startedAt - TOLERANCE;
    },
  };
}
