import { NoscriptPicturePipe } from './noscript-picture.pipe';

describe('NoscriptPicturePipe', () => {
  const markup = new NoscriptPicturePipe().transform(
    { src: '/images/a.jpg', alt: 'A "quoted" <name>', width: 538, height: 368 },
    '90vw',
  );
  const img = new DOMParser().parseFromString(markup, 'text/html').querySelector('img')!;

  it('keeps the original image with a WebP source', () => {
    expect(img.getAttribute('src')).toBe('/images/a.jpg');
    expect(img.previousElementSibling!.getAttribute('srcset')).toContain('/images/a.webp');
  });

  it('keeps alt text that holds quotes and angle brackets', () => {
    expect(img.alt).toBe('A "quoted" <name>');
  });
});
