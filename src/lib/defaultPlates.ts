export interface DefaultPlate {
  id: string;
  label: string;
  drawableRef: string;
  url: string;
}

export const DEFAULT_PLATES: DefaultPlate[] = [
  {
    id: 'autumn_library',
    label: 'Autumn Study',
    drawableRef: 'drawable://img_autumn_library',
    url: '/assets/plates/img_autumn_library.jpg',
  },
  {
    id: 'cover_botanical',
    label: 'Botanical Press',
    drawableRef: 'drawable://img_cover_botanical',
    url: '/assets/plates/img_cover_botanical.jpg',
  },
  {
    id: 'empty_bookshelf',
    label: 'Quiet Bookshelf',
    drawableRef: 'drawable://img_empty_bookshelf',
    url: '/assets/plates/img_empty_bookshelf.jpg',
  },
  {
    id: 'evening_tea',
    label: 'Evening Tea',
    drawableRef: 'drawable://img_evening_tea',
    url: '/assets/plates/img_evening_tea.jpg',
  },
  {
    id: 'forest_trail',
    label: 'Forest Trail',
    drawableRef: 'drawable://img_forest_trail',
    url: '/assets/plates/img_forest_trail.jpg',
  },
  {
    id: 'misty_river',
    label: 'Misty River',
    drawableRef: 'drawable://img_misty_river',
    url: '/assets/plates/img_misty_river.jpg',
  },
  {
    id: 'moonlit_balcony',
    label: 'Moonlit Balcony',
    drawableRef: 'drawable://img_moonlit_balcony',
    url: '/assets/plates/img_moonlit_balcony.jpg',
  },
  {
    id: 'rainy_window',
    label: 'Rainy Window',
    drawableRef: 'drawable://img_rainy_window',
    url: '/assets/plates/img_rainy_window.jpg',
  },
];

export function resolveDefaultPlateUrl(uri?: string | null): string | null {
  if (!uri) return null;
  if (uri.startsWith('drawable://')) {
    const name = uri.replace('drawable://', '').trim();
    const match = DEFAULT_PLATES.find((p) => p.drawableRef === uri || p.url.endsWith(`/${name}.jpg`));
    return match ? match.url : `/assets/plates/${name}.jpg`;
  }
  if (uri.startsWith('res://drawable/')) {
    const name = uri.replace('res://drawable/', '').trim();
    return `/assets/plates/${name}.jpg`;
  }
  return null;
}

export function toCanonicalDrawableRef(uri?: string | null): string {
  if (!uri) return '';
  if (uri.startsWith('drawable://')) return uri;
  const match = DEFAULT_PLATES.find(
    (p) => uri === p.url || uri.endsWith(p.url) || uri === `res://drawable/${p.url.split('/').pop()?.replace('.jpg', '')}`,
  );
  return match ? match.drawableRef : uri;
}
