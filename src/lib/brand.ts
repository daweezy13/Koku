// Koku's brand palette. One source for every colour the app draws in code;
// styles.css mirrors these as CSS variables. See docs/BRAND.md.
//
// The interface uses only navy, gold, ivory and slate, plus green and red for
// gains and losses. The benchmark colours appear on charts and their keys only.
export const BRAND = {
  // Ink: the navy surfaces, darkest first.
  ink950: '#060A13', // page background
  ink900: '#0B1220', // brand navy, logo tile
  ink800: '#111A2B', // cards
  // Gold: the one accent. 400 is the one to reach for.
  gold300: '#FFD772', // highlights, bar tops
  gold400: '#FFC53D', // primary buttons, "your portfolio", focus
  gold600: '#C57406', // bar shading
  // Text
  ivory: '#F5F1E8', // headlines and body
  slate300: '#A9B2C3', // secondary text
  slate500: '#6E7891', // labels, axes
  // Gains and losses
  up: '#5ED4A0',
  down: '#FF7B72',
  // Chart only: the three benchmarks, kept clear of brand gold so "you" stands out.
  champagne: '#E6DAB4', // gold the metal (PAXG)
  ember: '#FF8A4C', // Bitcoin
  sky: '#7FA8FF', // S&P 500
} as const;

/** Order for categorical chart series such as the holdings donut. */
export const SERIES_COLORS = [
  BRAND.gold400, BRAND.champagne, BRAND.ember, BRAND.sky, BRAND.gold600, BRAND.slate300, BRAND.slate500,
];
