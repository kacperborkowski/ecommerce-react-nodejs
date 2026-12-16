// Letters that Unicode doesn't split into "letter + accent", so normalize()
// below wouldn't turn them into plain Latin letters
const SPECIAL_LETTERS: Record<string, string> = {
  ł: 'l',
  đ: 'd',
  ø: 'o',
  ß: 'ss',
  æ: 'ae',
};

// The address part of a product page, made from its name:
// "Voltix Nova 13 Pro" → "voltix-nova-13-pro", "Słuchawki Łódź" → "sluchawki-lodz"
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[łđøßæ]/g, (letter) => SPECIAL_LETTERS[letter])
      // "ó" becomes "o" + a separate accent mark, which the next line removes
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      // Anything else that isn't a letter or digit becomes a single dash
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100)
      .replace(/-+$/, '')
  );
}
