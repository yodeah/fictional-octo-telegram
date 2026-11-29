export const skinTones = { Umber: '#784630', Bronze: '#ab704c', Olive: '#c79469', Amber: '#dcab7d', Ivory: '#edc3a4' };
export const hairColors = { Ink: '#241923', Auburn: '#814530', Gold: '#bf9658', Silver: '#c9c3b8' };
export interface Appearance {
  skin: keyof typeof skinTones;
  hair: 'Cropped' | 'Braided' | 'Shaved';
  color: keyof typeof hairColors;
  gender: 'Man' | 'Woman' | 'Nonbinary';
}
export const defaultAppearance: Appearance = { skin: 'Bronze', hair: 'Cropped', color: 'Ink', gender: 'Man' };
