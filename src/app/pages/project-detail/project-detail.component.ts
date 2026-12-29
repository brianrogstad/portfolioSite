import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProjectsService } from '../../services/projects.service';
import { SeoService } from '../../services/seo.service';
import { ProjectDetail } from '../../models/project.model';
import { ConnectSectionComponent } from '../../components/connect-section/connect-section.component';
import { ClientsSectionComponent } from '../../components/clients-section/clients-section.component';
import { ParallaxComponent } from '../../components/parallax/parallax.component';
import { WebpSrcsetPipe } from '../../pipes/webp-srcset.pipe';
import { NoscriptPicturePipe } from '../../pipes/noscript-picture.pipe';
import { fallbackDescription } from './project-description';

interface ProjectNeighbor {
  id: string;
  title: string;
}

@Component({
  selector: 'app-project-detail',
  imports: [
    RouterLink,
    ConnectSectionComponent,
    ClientsSectionComponent,
    ParallaxComponent,
    WebpSrcsetPipe,
    NoscriptPicturePipe,
  ],
  templateUrl: './project-detail.component.html',
  styleUrl: './project-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailComponent implements OnInit {
  /** The media column: most of the page to 1620px, then a centred 40%. */
  readonly imageSizes = '(max-width: 1620px) 90vw, 40vw';

  private route = inject(ActivatedRoute);
  private projectsService = inject(ProjectsService);
  private seo = inject(SeoService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  project?: ProjectDetail;
  projectId = '';
  loading = true;
  /** Said by the live region when a client-side load finishes. */
  loadStatus = '';
  /**
   * True when the project's data failed to load (a rejected import: offline,
   * a dropped chunk, a bad deploy). Distinct from `project === undefined`
   * after a successful load, which means the id is genuinely unknown. Without
   * this the template told visitors the project doesn't exist, which is the
   * wrong diagnosis and offers no way forward.
   */
  loadFailed = false;
  prevProject?: ProjectNeighbor;
  nextProject?: ProjectNeighbor;
  sectionLabel?: string;
  /**
   * Title from the home-cards manifest, known before the project's own data
   * arrives, so the loading state can say what it is fetching instead of a
   * bare "Loading…".
   */
  knownTitle?: string;
  /**
   * Number of the one load allowed to touch the page. Every navigation, retry
   * and the component's destruction moves it on, so an import still pending
   * for a project the visitor has already left settles into nothing: it can't
   * put that project, or its failure, on the URL now showing, nor end that
   * page's loading state.
   */
  private currentLoad = 0;

  ngOnInit() {
    this.destroyRef.onDestroy(() => this.currentLoad++);
    this.route.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.projectId = params['id'];
      const nav = this.projectsService.getProjectNav(this.projectId);
      this.prevProject = nav.prev;
      this.nextProject = nav.next;
      this.sectionLabel = nav.section;
      this.knownTitle = nav.title;
      this.loadProject();
    });
  }

  /** Re-runs the data load for the current route. Bound to the retry action. */
  retry() {
    this.loadProject();
  }

  private loadProject() {
    // Taken before the cached path below, so going back to a cached project
    // also retires the import of the one just left.
    const load = ++this.currentLoad;
    const superseded = () => load !== this.currentLoad;
    this.loadFailed = false;
    this.loadStatus = '';

    // Prerendered pages carry their project data; using it synchronously keeps
    // hydration on the server-rendered DOM instead of tearing it down to a
    // loading state and repainting.
    const ready = this.projectsService.peek(this.projectId);
    if (ready) {
      this.applyProject(ready);
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }

    this.project = undefined;
    this.loading = true;
    // OnPush: entering the loading state is a field write with no event
    // behind it, so without this the loading copy never paints when the
    // route params change on an already-mounted component.
    this.cdr.markForCheck();

    this.projectsService
      .getProject(this.projectId)
      .then((data) => {
        if (!superseded()) this.applyProject(data);
      })
      .catch(() => {
        if (superseded()) return;
        this.loadFailed = true;
        this.seo.update({
          title: 'Project Unavailable — Brian Rogstad',
          description: 'This project could not be loaded. Try again in a moment.',
          path: `/projects/${this.projectId}/`,
        });
      })
      .finally(() => {
        if (superseded()) return;
        this.loading = false;
        if (this.project) this.loadStatus = `${this.project.title} loaded`;
        this.cdr.markForCheck();
      });
  }

  private applyProject(data: ProjectDetail | undefined) {
    this.project = data;
    if (data) {
      const title = `${data.title} — Brian Rogstad`;
      const leadImage = data.media?.find((m) => m.type === 'image')?.src ?? data.images?.[0]?.src;
      this.seo.update({
        title,
        description: data.description ?? fallbackDescription(data.title, data.category),
        path: `/projects/${this.projectId}/`,
        image: leadImage,
        type: 'article',
      });
    } else {
      this.seo.update({
        title: 'Project Not Found — Brian Rogstad',
        description: "The project you're looking for doesn't exist.",
        path: `/projects/${this.projectId}/`,
      });
    }
  }
}
