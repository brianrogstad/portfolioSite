import imageWidths from './image-widths.json';
import { WebpSrcsetPipe } from './webp-srcset.pipe';

describe('WebpSrcsetPipe.transform', () => {
  const pipe = new WebpSrcsetPipe();

  it('lists each smaller copy and then the full-size sibling, by width', () => {
    const [src, { width, widths }] = Object.entries(imageWidths)[0];
    const name = src.replace(/^\/images\//, '').replace(/\.\w+$/, '');

    expect(pipe.transform(src)).toBe(
      [
        ...widths.map((w) => `/images/sized/${name}-${w}w.webp ${w}w`),
        `/images/${name}.webp ${width}w`,
      ].join(', '),
    );
    expect(Math.max(...widths)).toBeLessThan(width);
  });

  it('gives an image with no copies its WebP sibling alone', () => {
    expect(pipe.transform('/images/none/none.jpg')).toBe('/images/none/none.webp');
    expect(pipe.transform(undefined)).toBe('');
  });
});
