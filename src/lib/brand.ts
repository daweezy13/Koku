// Koku's brand palette. One source for every colour the app draws in code;
// styles.css mirrors these as CSS variables. See docs/BRAND.md.
export const BRAND = {
  // Ink: the navy surfaces, darkest first.
  ink950: '#060A13', // page background
  ink900: '#0B1220', // brand navy, logo tile
  ink800: '#111A2B', // cards
  ink700: '#1A2438', // raised surfaces, hover
  // Gold: the brand accent. 400 is the one to reach for.
  gold200: '#FFE3A1',
  gold300: '#FFD772', // bar tops, highlights
  gold400: '#FFC53D', // primary buttons, "your portfolio", focus
  gold500: '#F2A10F', // pressed, gradients
  gold600: '#C57406', // bar sides, shadows
  // Text
  ivory: '#F5F1E8', // headlines and body
  slate300: '#A9B2C3', // secondary text
  slate500: '#6E7891', // labels, axes
  // Signal
  up: '#5ED4A0',
  down: '#FF7B72',
  // Data: benchmarks stay clear of brand gold so "you" always stands out.
  champagne: '#E6DAB4', // gold the metal (PAXG)
  ember: '#FF8A4C', // Bitcoin
  sky: '#7FA8FF', // S&P 500
  lilac: '#B49CFF', // extra series, first compared wallet
  mint: '#63D7CF', // second compared wallet
  rose: '#F28DB8', // third compared wallet
} as const;

/** Order for categorical series such as the holdings donut. */
export const SERIES_COLORS = [
  BRAND.gold400, BRAND.sky, BRAND.champagne, BRAND.ember, BRAND.up, BRAND.lilac, BRAND.gold600, BRAND.slate500,
];
