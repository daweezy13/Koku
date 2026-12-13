# Koku brand

## Logo
A bar chart inside a grain of rice: four gold bars clipped to a tilted rice grain,
rising left to right. A koku is a measure of rice. Files: `public/koku-mark.svg`
(mark on its navy tile), `public/favicon.svg` and `src/components/Logo.tsx` (the mark
in code). The wordmark is "koku" in lowercase Geist SemiBold. Keep the mark on
Ink 900 or darker.

## Palette
The interface uses navy, gold and ivory, with slate for quieter text and green and
red only for gains and losses. Gold is the one accent: the brand, primary actions and
"your portfolio". The three benchmark colours appear only on charts and their keys.

| Role | Name | Hex |
| --- | --- | --- |
| Page background | Ink 950 | `#060A13` |
| Brand navy, logo tile | Ink 900 | `#0B1220` |
| Cards | Ink 800 | `#111A2B` |
| Highlights, bar tops | Gold 300 | `#FFD772` |
| **Primary: buttons, your portfolio, focus** | **Gold 400** | **`#FFC53D`** |
| Bar shading | Gold 600 | `#C57406` |
| Text | Ivory | `#F5F1E8` |
| Secondary text | Slate 300 | `#A9B2C3` |
| Labels, axes | Slate 500 | `#6E7891` |
| Gains | Up | `#5ED4A0` |
| Losses | Down | `#FF7B72` |
| Chart only: Gold (PAXG) | Champagne | `#E6DAB4` |
| Chart only: Bitcoin | Ember | `#FF8A4C` |
| Chart only: S&P 500 | Sky | `#7FA8FF` |

The same values live in `src/lib/brand.ts` (for charts and the share card) and as
CSS variables at the top of `src/styles.css`. Change a colour in all three places.

## Type
- Headlines: Newsreader, regular, with italics for the one word that carries the point.
- Interface: Geist.
- Numbers: Geist Mono.
