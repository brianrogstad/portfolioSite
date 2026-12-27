import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { RouteFocusService } from './services/route-focus.service';

export interface NavItem {
  label: string;
  route?: string;
  external?: boolean;
  children?: NavItem[];
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private platformId = inject<object>(PLATFORM_ID);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private changeDetector = inject(ChangeDetectorRef);

  constructor() {
    // A route change swaps the whole main view; without this, focus stays on
    // the nav link that was activated.
    inject(RouteFocusService).start();
  }

  mobileMenuOpen = false;
  // The closed drawer is only moved off screen, so it is made inert to leave
  // the tab order and the accessibility tree.
  readonly drawerInert = signal(true);
  private menuOpener: HTMLElement | null = null;
  openDropdownLabel: string | null = null;
  forceClosedDropdown: string | null = null;
  startYear = 2009;
  currentYear = new Date().getFullYear();
  // Matches the CSS `laptop` breakpoint (max-width 1279px) where the nav
  // switches between the hamburger and the desktop nav — above this width the
  // mobile menu is closed since its toggle/close buttons are no longer shown.
  private readonly DESKTOP_BREAKPOINT = 1279;

  @HostListener('window:resize')
  onResize() {
    if (isPlatformBrowser(this.platformId) && window.innerWidth > this.DESKTOP_BREAKPOINT) {
      this.closeMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (!this.mobileMenuOpen) return;
    this.closeMenu();
    // The opener is display:none until the menu-open class is gone.
    this.changeDetector.detectChanges();
    this.menuOpener?.focus();
  }

  get yearRange(): string {
    return this.startYear === this.currentYear
      ? `${this.currentYear}`
      : `${this.startYear}-${this.currentYear}`;
  }

  navItems: NavItem[] = [
    { label: 'Home', route: '/' },
    { label: 'About', route: '/about' },
    {
      label: 'My Projects',
      children: [
        { label: 'Version Seven', route: '/projects/version-seven' },
        { label: "Ana's Journal", route: '/projects/ana-journal' },
        { label: 'League Index', route: 'https://theleagueindex.com', external: true },
      ],
    },
    {
      label: 'Client & Agency Work',
      children: [
        { label: 'US Bancorp', route: '/projects/usb' },
        { label: 'Tremor Technologies', route: '/projects/tremor' },
        { label: 'FindLaw (Thomson Reuters)', route: '/projects/findlaw' },
      ],
    },
    {
      label: 'Creative',
      children: [
        { label: 'Logo Design Process', route: '/projects/logo' },
        { label: 'Character Development', route: '/projects/rough' },
        { label: 'Observational Sketches', route: '/projects/life' },
      ],
    },
  ];

  openMobileMenu(event: Event) {
    event.preventDefault();
    this.menuOpener = event.currentTarget as HTMLElement | null;
    this.mobileMenuOpen = true;
    this.drawerInert.set(false);
  }

  closeMobileMenu(event: Event) {
    event.preventDefault();
    this.closeMenu();
  }

  closeMenu() {
    if (!this.mobileMenuOpen) return;
    this.mobileMenuOpen = false;
    void this.inertAfterSlideOut();
  }

  /**
   * Inert elements also lose :hover, so going inert at once would drop the
   * highlight on a tapped link while the drawer is still on screen.
   */
  private async inertAfterSlideOut() {
    // Renders the closed class so the slide-out exists to be waited on.
    this.changeDetector.detectChanges();
    const drawer = this.host.nativeElement.querySelector('#mobile-menu');
    await Promise.allSettled(drawer?.getAnimations().map((a) => a.finished) ?? []);
    // Reopened while it was sliding out.
    if (!this.mobileMenuOpen) this.drawerInert.set(true);
  }

  openDropdown(label: string) {
    this.openDropdownLabel = label;
    this.forceClosedDropdown = null;
  }

  closeDropdown() {
    this.openDropdownLabel = null;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  onDropdownFocusOut(event: FocusEvent) {
    const dropdown = event.currentTarget as HTMLElement;
    const related = event.relatedTarget as HTMLElement | null;
    if (!related || !dropdown.contains(related)) {
      this.openDropdownLabel = null;
    }
  }

  /**
   * Stable id linking a dropdown toggle to the list it expands.
   * e.g. "Client & Agency Work" -> "nav-dropdown-client-agency-work"
   */
  dropdownId(label: string): string {
    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `nav-dropdown-${slug}`;
  }

  onDropdownKeydown(event: KeyboardEvent, label: string) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.openDropdownLabel = null;
      this.forceClosedDropdown = label;
      const dropdown = (event.target as HTMLElement).closest('.dropdown');
      const toggle = dropdown?.querySelector('.dropdown-toggle') as HTMLElement;
      toggle?.focus();
    }
  }
}
