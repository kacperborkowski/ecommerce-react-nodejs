import { slugify } from './slug.js';

describe('slugify', () => {
  it('makes a lower-case address part from a product name', () => {
    expect(slugify('Voltix Nova 13 Pro')).toBe('voltix-nova-13-pro');
  });

  it('turns Polish letters into plain ones', () => {
    expect(slugify('Słuchawki Łódź Żółte')).toBe('sluchawki-lodz-zolte');
  });

  it('replaces any other characters with single dashes', () => {
    expect(slugify('  Watch 5 (2026) — 44mm / Black!  ')).toBe(
      'watch-5-2026-44mm-black',
    );
  });

  it('gives an empty result when nothing is left', () => {
    expect(slugify('!!! ???')).toBe('');
  });

  it('keeps addresses short', () => {
    const slug = slugify('a '.repeat(200));
    expect(slug.length).toBeLessThanOrEqual(100);
    expect(slug.endsWith('-')).toBe(false);
  });
});
