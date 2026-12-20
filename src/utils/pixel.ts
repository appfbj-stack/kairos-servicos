/**
 * Meta Pixel helper — Kairós Serviços
 * Reutiliza o mesmo Pixel oficial das landing pages Kairós (3494332054081329).
 */
export const META_PIXEL_ID = '3494332054081329';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function trackPixel(event: string, params?: Record<string, unknown>): void {
  try {
    if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
      if (params) {
        window.fbq('track', event, params);
      } else {
        window.fbq('track', event);
      }
    }
  } catch {
    // Nunca quebra a experiência do usuário caso adblock bloqueie o Pixel
  }
}
