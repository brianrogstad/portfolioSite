import { Pipe, PipeTransform } from '@angular/core';
import { WebpSrcsetPipe } from './webp-srcset.pipe';

interface Picture {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The markup for a `<noscript>` copy of a picture that otherwise mounts after
 * boot, so the server's HTML still carries it. Bind it with `[innerHTML]`: with
 * scripting on the browser reads a `<noscript>`'s content as plain text, so no
 * image is made and nothing is fetched.
 */
@Pipe({ name: 'noscriptPicture', standalone: true })
export class NoscriptPicturePipe implements PipeTransform {
  private readonly srcset = new WebpSrcsetPipe();

  transform({ src, alt, width, height, className }: Picture, sizes: string): string {
    const source = `<source type="image/webp" srcset="${escape(this.srcset.transform(src))}" sizes="${escape(sizes)}">`;
    const cls = className ? ` class="${escape(className)}"` : '';
    return `<picture>${source}<img src="${escape(src)}" alt="${escape(alt)}" width="${width}" height="${height}" loading="lazy"${cls}></picture>`;
  }
}
