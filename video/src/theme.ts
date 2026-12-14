import { loadFont as loadNewsreader } from '@remotion/google-fonts/Newsreader';
import { loadFont as loadGeist } from '@remotion/google-fonts/Geist';
import { loadFont as loadGeistMono } from '@remotion/google-fonts/GeistMono';

const serif = loadNewsreader('normal', { weights: ['300', '400', '500'], subsets: ['latin'] });
loadNewsreader('italic', { weights: ['300', '400'], subsets: ['latin'] });
const sans = loadGeist('normal', { weights: ['400', '500', '600'], subsets: ['latin'] });
const mono = loadGeistMono('normal', { weights: ['400', '500'], subsets: ['latin'] });

export const fonts = {
  serif: `${serif.fontFamily}, Georgia, serif`,
  sans: `${sans.fontFamily}, system-ui, sans-serif`,
  mono: `${mono.fontFamily}, ui-monospace, monospace`,
};

// Same palette as the app (src/styles.css).
export const c = {
  ink950: '#060a13',
  ink900: '#0b1220',
  ink800: '#111a2b',
  ink700: '#1a2438',
  gold200: '#ffe3a1',
  gold300: '#ffd772',
  gold400: '#ffc53d',
  gold500: '#f2a10f',
  ivory: '#f5f1e8',
  slate300: '#a9b2c3',
  slate500: '#6e7891',
  champagne: '#e6dab4',
  ember: '#ff8a4c',
  sky: '#7fa8ff',
  up: '#5ed4a0',
  down: '#ff7b72',
  line: 'rgba(160, 180, 220, 0.12)',
  line2: 'rgba(160, 180, 220, 0.2)',
  surface: 'rgba(140, 165, 215, 0.05)',
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

// The browser viewport the app is captured at, in CSS pixels (scripts/capture.mjs).
export const VW = 1440;
export const VH = 1000;
