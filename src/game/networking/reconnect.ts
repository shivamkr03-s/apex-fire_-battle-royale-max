// Require a server welcome, not just an open transport. Static previews must not retry forever.
export const ARENA_HANDSHAKE_MS=4000;
export class ArenaReconnectPolicy {
  private failures=0;
  welcomed(){this.failures=0;}
  nextDelay():number|null {
    return [800,1600][this.failures++] ?? null;
  }
}
