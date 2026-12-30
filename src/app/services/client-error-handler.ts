import { DOCUMENT, ErrorHandler, Injectable, inject } from '@angular/core';

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

/**
 * Surfaces unhandled client errors instead of letting them fail silently in
 * front of a visitor. Each one still goes to the console (Angular's default),
 * and is also sent to the GA4 property the page already loads as a non-fatal
 * `exception` event. Only the error's type goes, never its message: a message
 * can carry anything, and the privacy page says the type is all that is sent.
 */
@Injectable()
export class ClientErrorHandler extends ErrorHandler {
  private readonly document = inject(DOCUMENT);

  override handleError(error: unknown): void {
    super.handleError(error);
    const gtag = (this.document.defaultView as GtagWindow | null)?.gtag;
    if (typeof gtag !== 'function') return;
    try {
      gtag('event', 'exception', { description: describe(error), fatal: false });
    } catch {
      // Reporting must never throw back into Angular's error path.
    }
  }
}

function describe(error: unknown): string {
  const reason =
    error && typeof error === 'object' && 'rejection' in error
      ? (error as { rejection: unknown }).rejection
      : error;
  // `name` is a plain property: only something shaped like a type name is sent.
  const name = reason instanceof Error ? reason.name : '';
  return /^[A-Za-z]{0,40}Error$/.test(name) ? name : 'Unknown';
}
