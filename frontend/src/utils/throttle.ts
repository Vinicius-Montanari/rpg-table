/**
 * Throttle: garante intervalo mínimo entre chamadas (em ms).
 * Usado para limitar o envio de move_token durante o arrasto (RF de performance).
 */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, intervalMs: number) {
  let last = 0;
  return (...args: A) => {
    const now = Date.now();
    if (now - last >= intervalMs) {
      last = now;
      fn(...args);
    }
  };
}
