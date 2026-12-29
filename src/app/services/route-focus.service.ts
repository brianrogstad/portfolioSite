import {
  ApplicationRef,
  DestroyRef,
  DOCUMENT,
  Injectable,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Moves focus to the new view after a client-side navigation.
 *
 * Activating a nav link left `document.activeElement` on that same header
 * anchor while the whole main view changed underneath it, so keyboard and
 * screen-reader users got no cue that anything happened and had to rediscover
 * the page from the persistent navigation (WCAG 2.4.3).
 *
 * The move waits for the view to settle: `NavigationEnd` fires while the old
 * page, or a project's loading heading, is still on screen, and focus put on
 * either is dropped to `<body>` when it is replaced.
 *
 * Focus lands on the destination's `<h1>` where there is one, so the heading
 * text announces the view; otherwise on the main landmark. Neither is added to
 * the tab order: they take `tabindex="-1"`, which makes them programmatically
 * focusable only.
 */
@Injectable({ providedIn: 'root' })
export class RouteFocusService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly appRef = inject(ApplicationRef);
  private readonly platformId = inject<object>(PLATFORM_ID);

  private started = false;
  /** The first NavigationEnd is the initial page load; focus belongs at the top of the document. */
  private isInitialNavigation = true;
  /** Only the newest navigation may move focus. */
  private navigation = 0;

  start(): void {
    if (this.started || !isPlatformBrowser(this.platformId)) return;
    this.started = true;

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (this.isInitialNavigation) {
          this.isInitialNavigation = false;
          return;
        }
        void this.focusWhenSettled(++this.navigation);
      });
  }

  private async focusWhenSettled(navigation: number): Promise<void> {
    const before = this.document.activeElement;
    await this.appRef.whenStable();
    if (navigation !== this.navigation) return;
    // A visitor who moved on by themselves during a slow load keeps their place.
    const now = this.document.activeElement;
    if (now && now !== before && now !== this.document.body) return;
    this.focusDestination();
  }

  private focusDestination(): void {
    const main = this.document.querySelector<HTMLElement>('#main-content');
    const target = main?.querySelector<HTMLElement>('h1') ?? main;
    if (!target) return;

    // Programmatically focusable, but never a tab stop.
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    // The router already restores scroll to the top of the new route; focusing
    // without scrolling avoids fighting it.
    target.focus({ preventScroll: true });
  }
}
