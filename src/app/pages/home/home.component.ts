import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProjectsService } from '../../services/projects.service';
import { SeoService } from '../../services/seo.service';
import { HomeCardSection } from '../../models/project.model';
import { WebpSrcsetPipe } from '../../pipes/webp-srcset.pipe';
import { NoscriptPicturePipe } from '../../pipes/noscript-picture.pipe';

@Component({
  selector: 'app-home',
  imports: [RouterLink, NgTemplateOutlet, WebpSrcsetPipe, NoscriptPicturePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit {
  /** The card grid's slot: one column to 768px, two to 1920px, then three. */
  readonly cardSizes = '(max-width: 768px) 90vw, (max-width: 1920px) 44vw, 28vw';

  private projectsService = inject(ProjectsService);
  private seo = inject(SeoService);

  lightSections: HomeCardSection[] = [];
  darkSections: HomeCardSection[] = [];

  constructor() {
    for (const section of this.projectsService.getHomeCardSections()) {
      (section.tone === 'dark' ? this.darkSections : this.lightSections).push(section);
    }
  }

  ngOnInit() {
    this.seo.update({
      title: 'Brian Rogstad | Designer and Frontend Engineer',
      description:
        'Designer and frontend engineer building UI, design systems, and applications in Angular and TypeScript. 15 years of enterprise product design for Thomson Reuters, Citi, Amtrak, and US Bank, plus AI character systems with mood and memory engines.',
      path: '/',
    });
  }

  /**
   * Builds a descriptive accessible name for a project CTA so screen-reader
   * users navigating by links list can tell which project each "View
   * Screenshots"/"View Site" link belongs to (WCAG 2.4.4).
   *
   * The visible label leads, so the accessible name contains it verbatim
   * (WCAG 2.5.3 Label in Name): speech-input users saying "click View
   * Screenshots" still match. An earlier version inserted the project name
   * mid-string ("View Version Seven screenshots"), which satisfied 2.4.4 and
   * broke 2.5.3.
   * e.g. ("View Screenshots", "Version Seven") -> "View Screenshots: Version Seven"
   */
  ctaAriaLabel(label: string, title: string): string {
    return `${label}: ${title}`;
  }
}
