import { Pipe, PipeTransform } from '@angular/core';
import imageWidths from './image-widths.json';
import { ToWebpPipe } from './to-webp.pipe';

const manifest: Record<string, { width: number; widths: number[] } | undefined> = imageWidths;

/**
 * The `srcset` for a WebP `<source>`: the smaller copies that
 * `scripts/generate-image-variants.mjs` made, then the full-size sibling.
 * An image with no copies gets the sibling alone. Pair it with `sizes`.
 */
@Pipe({
  name: 'webpSrcset',
  standalone: true,
})
export class WebpSrcsetPipe implements PipeTransform {
  private readonly toWebp = new ToWebpPipe();

  transform(src: string | null | undefined): string {
    const full = this.toWebp.transform(src);
    const entry = src ? manifest[src] : undefined;
    if (!entry) return full;
    const base = full.replace(/^\/images\//, '/images/sized/').replace(/\.webp$/, '');
    return [...entry.widths.map((w) => `${base}-${w}w.webp ${w}w`), `${full} ${entry.width}w`].join(
      ', ',
    );
  }
}
