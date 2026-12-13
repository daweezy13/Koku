# Koku brand

## Logo
A bar chart inside a grain of rice: four gold bars clipped to a tilted rice grain,
rising left to right, with a live dot just past the grain's tip. A koku is a measure
of rice. In the app the dot pulses, and on hover it blinks while the bars ripple.
Files: `public/koku-mark.svg` (mark on its navy tile), `public/favicon.svg` and
`src/components/Logo.tsx` (the mark in code). The wordmark is "koku" in lowercase
Geist SemiBold. Keep the mark on Ink 900 or darker.

## Palette
Navy for surfaces, gold for the one thing that matters on each screen, ivory for text.
Gold is reserved for the brand, primary actions and "your portfolio". The three
benchmarks use data colours that never compete with it.

| Role | Name | Hex |
| --- | --- | --- |
| Page background | Ink 950 | `#060A13` |
| Brand navy, logo tile | Ink 900 | `#0B1220` |
| Cards | Ink 800 | `#111A2B` |
| Raised surfaces | Ink 700 | `#1A2438` |
| Highlight | Gold 200 | `#FFE3A1` |
| Bar tops | Gold 300 | `#FFD772` |
| **Primary: buttons, your portfolio, focus** | **Gold 400** | **`#FFC53D`** |
| Pressed, gradients | Gold 500 | `#F2A10F` |
| Bar sides, shadows | Gold 600 | `#C57406` |
| Text | Ivory | `#F5F1E8` |
| Secondary text | Slate 300 | `#A9B2C3` |
| Labels, axes | Slate 500 | `#6E7891` |
| Gains | Up | `#5ED4A0` |
| Losses | Down | `#FF7B72` |
| Gold (PAXG) benchmark | Champagne | `#E6DAB4` |
| Bitcoin benchmark | Ember | `#FF8A4C` |
| S&P 500 benchmark | Sky | `#7FA8FF` |
| Compared wallet 1, extra series | Lilac | `#B49CFF` |
| Compared wallet 2 | Mint | `#63D7CF` |
| Compared wallet 3 | Rose | `#F28DB8` |

The same values live in `src/lib/brand.ts` (for charts and the share card) and as
CSS variables at the top of `src/styles.css`. Change a colour in all three places.

## Type
- Headlines: Newsreader, regular, with italics for the one word that carries the point.
- Interface: Geist.
- Numbers: Geist Mono.
