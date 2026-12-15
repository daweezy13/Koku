import React from 'react';
import { Audio, Composition, interpolate, staticFile, useVideoConfig } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import capture from './capture.json';
import { Em } from './components';
import { Hindsight, Outro, Phone, Stake, Sting } from './scenes/Titles';
import { c, FPS, HEIGHT, WIDTH } from './theme';
import { Beat, box, sceneFrames, TOP, union, Walkthrough, WalkScene } from './walkthrough';

const T = 12; // frames each crossfade overlaps
const sec = (s: number) => Math.round(s * FPS);

// Figures the video quotes, read from the app by scripts/capture.mjs. Nothing here is typed in by hand.
const f = capture.facts;
const walletPct = Number(f.returnPct.replace('%', '')) * (f.returnDown ? -1 : 1);
const COLORS: Record<string, string> = { Gold: c.champagne, Bitcoin: c.ember, 'S&P 500': c.sky };
const bench = (name: string): Stake => {
  const b = f.benchmarks.find((x) => x.name === name);
  if (!b) throw new Error(`No ${name} benchmark in the capture. Run npm run capture.`);
  return { label: name, pct: b.pct, color: COLORS[name] };
};
const STAKES: Stake[] = [bench('Bitcoin'), bench('Gold'), bench('S&P 500'), { label: 'This wallet’s coins', pct: walletPct, color: c.gold400 }];
const QUESTIONS = [
  <>$100 in Bitcoin, 90 days ago.</>,
  <>What if it had been <Em>gold</Em>?</>,
  <>Or the <Em>S&amp;P 500</Em>?</>,
  <>And what your <Em>wallet</Em> holds?</>,
];
const asOf = new Date(`${f.capturedAt}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const exit = f.exitLine.match(/(saved|cost) you (\$[\d,.]+?)\.?$/);
const exitHead = exit ? (
  <>Selling {exit[1]} this wallet <Em>{exit[2]}</Em>.</>
) : (
  <>{f.exitLine}</>
);
const verdictSub = f.verdictSub.replace(/^You /, 'It ').replace('Gold', 'gold').replace('S&P 500', 'the S&P 500');

const CG = (call: string) => ({ source: 'coingecko' as const, call });
const o = (key: string) => box('overview-90d', key);
const b9 = (key: string) => box('benchmarks-90d', key);
// Once a starting amount is set the page is a little taller, so later beats read their boxes from that capture.
const bs = (key: string) => box('benchmarks-stake', key);
const usd0 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const x = (key: string) => box('exits', key);
const twoCards = { ...o('scoreboard'), w: 740 };

const getIn: WalkScene = {
  id: 'get-in',
  eyebrow: 'Get in',
  shot: 'landing',
  endpoint: { source: 'solana', call: 'Sign-In With Solana · ed25519 signature, checked in the browser' },
  beats: [
    {
      head: <>Sign in with your <Em>Solana</Em> wallet.</>,
      sub: 'One free signature. Never a transaction.',
      secs: 4.5,
      focus: union(box('landing', 'signIn'), box('landing', 'demo'), box('landing', 'headline')),
      maxZoom: 1.45,
      actions: [{ on: box('landing', 'signIn'), t: 0.35, shot: 'landing-hover', hover: true }],
    },
    {
      head: <>Or open the <Em>demo</Em> wallet.</>,
      secs: 3.5,
      actions: [{ on: box('landing', 'demo'), t: 0.5, shot: 'landing' }],
    },
  ],
};

const overview: WalkScene = {
  id: 'overview',
  eyebrow: 'Overview',
  tab: 'Overview',
  shot: 'overview-30d',
  endpoint: CG('GET /onchain/wallets/{address}/balances'),
  beats: [
    {
      head: <>First, a plain <Em>verdict</Em>.</>,
      sub: 'Pick a period: 30 days to a year.',
      secs: 4.5,
      focus: o('hero'),
      actions: [{ on: o('p90'), t: 0.55, shot: 'overview-90d' }],
    },
    {
      head: <>What you hold today, held 90 days: {f.returnDown ? 'down' : 'up'} <Em>{f.returnPct}</Em>.</>,
      sub: `${verdictSub} It replays today’s holdings, not what you paid.`,
      secs: 7,
      mark: o('verdict'),
    },
    {
      head: <>What if it had been <Em>gold</Em>?</>,
      sub: 'Each card is one alternative: the gap in points, plus beta and correlation.',
      secs: 6,
      focus: twoCards,
      mark: { ...twoCards, w: 736 },
    },
    {
      head: <>Or {f.swapped.name}. Or oil. <Em>Your pick</Em>.</>,
      sub: 'Swap any card for another commodity, coin or stock.',
      secs: 6,
      focus: o('scoreboard'),
      actions: [{ on: o('swap'), t: 0.35, shot: 'overview-swap' }],
      mark: box('overview-swap', 'equity'),
    },
    {
      head: <>Every one priced by <Em>Coingecko</Em>.</>,
      sub: 'Tokenized gold, silver, oil and stocks, beside the coins themselves.',
      secs: 4.5,
    },
  ],
};

const benchmarks: WalkScene = {
  id: 'benchmarks',
  eyebrow: 'Benchmarks',
  tab: 'Benchmarks',
  shot: 'benchmarks-30d',
  endpoint: CG('GET /coins/{id}/market_chart'),
  beats: [
    {
      head: <>The same start, in <Em>hindsight</Em>.</>,
      sub: 'Your portfolio and each reference from the same day, as a percentage.',
      secs: 6.5,
      focus: union(b9('periods'), b9('race')),
      actions: [{ on: b9('p90'), t: 0.35, shot: 'benchmarks-90d' }],
      mark: b9('race'),
    },
    {
      head: <>Or type what you <Em>started</Em> with.</>,
      sub: `Percentages become dollars: here, the ${usd0(f.stake)} this portfolio was worth then.`,
      secs: 6.5,
      focus: union(b9('refs'), bs('race')),
      actions: [{ on: b9('useThen'), t: 0.3, shot: 'benchmarks-stake' }],
      mark: bs('race'),
    },
    {
      head: <>Where each {usd0(f.stake)} <Em>ended up</Em>.</>,
      sub: `This wallet is ${f.place} of ${f.placeOf}.`,
      secs: 5.5,
      focus: union(bs('standings'), bs('add')),
      mark: bs('standings'),
    },
    {
      head: <>Add a friend’s wallet, or a <Em>trader’s</Em>.</>,
      sub: 'It is measured exactly like yours.',
      secs: 5,
      mark: bs('add'),
      actions: [{ on: { ...bs('add'), w: 500 }, t: 0.3, hover: true }],
    },
    {
      head: <>Then the <Em>risk</Em> each one took.</>,
      sub: 'Volatility, worst drop, Sharpe and worst day, side by side.',
      secs: 6.5,
      focus: bs('risk'),
      actions: [{ on: bs('riskRow'), t: 0.4, shot: 'benchmarks-risk', hover: true }],
    },
    {
      head: <>And what <Em>drove</Em> the return.</>,
      sub: 'Holding by holding, in dollars.',
      secs: 5,
      focus: bs('drivers'),
      mark: bs('drivers'),
    },
  ],
};

const holdings: WalkScene = {
  id: 'holdings',
  eyebrow: 'Holdings',
  tab: 'Holdings',
  shot: 'holdings',
  endpoint: CG('GET /coins/solana/contract/{mint}/market_chart'),
  beats: [
    {
      head: <>Your mix, by <Em>type</Em>.</>,
      sub: 'Every coin is tagged from Coingecko’s categories.',
      secs: 6,
      focus: union(box('holdings-type', 'seg'), box('holdings-type', 'mix')),
      actions: [{ on: box('holdings', 'byType'), t: 0.3, shot: 'holdings-type' }],
      mark: box('holdings-type', 'mix'),
    },
    {
      head: <>Open any <Em>coin</Em>.</>,
      sub: 'Average buy, price now, return since, and your buys on the chart.',
      secs: 8,
      focus: box('holdings-open', 'open'),
      actions: [{ on: box('holdings-type', 'first'), t: 0.2, shot: 'holdings-open' }],
      mark: box('holdings-open', 'open'),
    },
  ],
};

const ladder: Beat[] = f.hasLadder
  ? [
      {
        head: <>What if you’d sold in <Em>stages</Em>?</>,
        sub: 'Replay 2x, 5x and 10x exits against what you actually did.',
        secs: 6,
        focus: x('ladder'),
        actions: [
          { on: x('cautious'), t: 0.3, shot: 'exits-cautious' },
          { on: x('balanced'), t: 0.6, shot: 'exits' },
        ],
        mark: x('ladder'),
      },
    ]
  : [];

const exits: WalkScene = {
  id: 'exits',
  eyebrow: 'Exits',
  tab: 'Exits',
  shot: 'exits',
  endpoint: CG('GET /onchain/networks/solana/wallets/{address}/trades'),
  beats: [
    { head: <>Hindsight on every <Em>sale</Em>.</>, sub: 'The chart asks what was worth holding. This asks how you traded.', secs: 5, focus: x('hero') },
    { head: exitHead, sub: 'What you sold, against what it is worth today.', secs: 5, mark: x('headline') },
    {
      head: <>Each sale, today and at its later <Em>peak</Em>.</>,
      secs: 6,
      focus: { ...x('sales'), w: 760 },
      mark: { ...x('sales'), w: 756 },
    },
    ...ladder,
  ],
};

const lb = (key: string) => box('leaderboard', key);
const leaderboard: WalkScene = {
  id: 'leaderboard',
  eyebrow: 'Leaderboard',
  tab: 'Leaderboard',
  shot: 'leaderboard',
  endpoint: CG('GET /onchain/networks/solana/tokens/{mint}/top_traders'),
  beats: [
    {
      head: <>You, beside each coin’s top <Em>50</Em> traders.</>,
      sub: 'Where your entry price lands among the most profitable wallets.',
      secs: 6.5,
      focus: { ...lb('list'), w: 720, h: lb('first').h },
    },
    {
      head: <>{f.rivalSymbol}: bought {f.rivalSide} than <Em>{f.rivalBeat} of {f.rivalOf}</Em>.</>,
      secs: 6.5,
      focus: lb('first'),
      maxZoom: 2.2,
      mark: lb('first'),
    },
  ],
};

const share: WalkScene = {
  id: 'share',
  eyebrow: 'Share',
  shot: 'overview-90d',
  beats: [
    {
      head: <>Share the <Em>scorecard</Em>.</>,
      secs: 3.5,
      focus: TOP,
      actions: [{ on: o('share'), t: 0.4, shot: 'share-night' }],
    },
    {
      head: <>Numbers only. Never your <Em>address</Em>.</>,
      secs: 5.5,
      focus: box('share-night', 'sheet'),
      maxZoom: 1.25,
      actions: [
        { on: box('share-night', 'gold'), t: 0.3, shot: 'share-gold' },
        { on: box('share-night', 'night'), t: 0.72, shot: 'share-night' },
      ],
    },
  ],
};

// The short cut for X: one beat per idea.
const promoWallet: WalkScene = {
  id: 'promo-wallet',
  eyebrow: 'Your wallet',
  shot: 'overview-90d',
  endpoint: CG('GET /onchain/wallets/{address}/balances'),
  beats: [
    { head: <>Koku reads your wallet and gives a plain <Em>verdict</Em>.</>, sub: 'What you hold today, replayed over the period.', secs: 4.5, focus: o('hero'), mark: o('verdict') },
    { head: <>Then the <Em>what-ifs</Em>: gold, Bitcoin, the S&amp;P 500.</>, secs: 4, focus: twoCards, mark: { ...twoCards, w: 736 } },
    {
      head: <>Or {f.swapped.name}. Or oil. <Em>Your pick</Em>.</>,
      secs: 4,
      focus: o('scoreboard'),
      actions: [{ on: o('swap'), t: 0.3, shot: 'overview-swap' }],
      mark: box('overview-swap', 'equity'),
    },
  ],
};
const promoChart: WalkScene = {
  id: 'promo-chart',
  eyebrow: 'Benchmarks',
  shot: 'benchmarks-90d',
  endpoint: CG('GET /coins/{id}/market_chart'),
  beats: [{ head: <>The same start, in <Em>hindsight</Em>.</>, sub: 'Day by day, with the risk each one took.', secs: 4.5, focus: b9('race'), mark: b9('race') }],
};
const promoExits: WalkScene = {
  id: 'promo-exits',
  eyebrow: 'Exits',
  shot: 'exits',
  endpoint: CG('GET /onchain/networks/solana/wallets/{address}/trades'),
  beats: [{ head: <>Hindsight on every <Em>sale</Em>.</>, sub: 'Each coin you sold, valued today and at its later peak.', secs: 4.5, focus: x('hero'), mark: x('headline') }],
};
const promoShare: WalkScene = {
  id: 'promo-share',
  eyebrow: 'Share',
  shot: 'share-night',
  beats: [
    {
      head: <>Share the numbers. Never your <Em>address</Em>.</>,
      secs: 4.5,
      focus: box('share-night', 'sheet'),
      maxZoom: 1.25,
      actions: [{ on: box('share-night', 'gold'), t: 0.45, shot: 'share-gold' }],
    },
  ],
};

type Scene = { id: string; frames: number; node: React.ReactNode };
const walk = (scene: WalkScene): Scene => ({ id: scene.id, frames: sceneFrames(scene), node: <Walkthrough scene={scene} /> });
const hindsight = (secs: number): Scene => ({
  id: 'hindsight',
  frames: sec(secs),
  node: <Hindsight frames={sec(secs)} days={90} stakes={STAKES} questions={QUESTIONS} asOf={asOf} />,
});

const DEMO: Scene[] = [
  hindsight(16),
  { id: 'sting', frames: sec(3), node: <Sting /> },
  walk(getIn),
  walk(overview),
  walk(benchmarks),
  walk(holdings),
  walk(exits),
  walk(leaderboard),
  walk(share),
  { id: 'phone', frames: sec(4), node: <Phone /> },
  { id: 'outro', frames: sec(7), node: <Outro /> },
];

const PROMO: Scene[] = [
  hindsight(12),
  { id: 'sting', frames: sec(2.5), node: <Sting /> },
  walk(promoWallet),
  walk(promoChart),
  walk(promoExits),
  walk(promoShare),
  { id: 'outro', frames: sec(5), node: <Outro /> },
];

const total = (scenes: Scene[]) => scenes.reduce((sum, s) => sum + s.frames, 0);

type Props = { music: boolean; voiceover: boolean };

const Film: React.FC<Props & { scenes: Scene[] }> = ({ scenes, music, voiceover }) => {
  const { durationInFrames } = useVideoConfig();
  // The track sits under everything, lower still under a narration, and fades with the picture.
  const level = voiceover ? 0.22 : 0.6;
  return (
    <>
      <TransitionSeries>
        {scenes.flatMap((s, i) => {
          const last = i === scenes.length - 1;
          // Each scene runs T frames into the next one's crossfade, so the listed lengths add up to the total.
          const seq = (
            <TransitionSeries.Sequence key={s.id} durationInFrames={s.frames + (last ? 0 : T)}>
              {s.node}
            </TransitionSeries.Sequence>
          );
          if (last) return [seq];
          return [
            seq,
            <TransitionSeries.Transition key={`${s.id}-t`} presentation={fade()} timing={linearTiming({ durationInFrames: T })} />,
          ];
        })}
      </TransitionSeries>
      {music && (
        <Audio
          src={staticFile('music.mp3')}
          volume={(fr) => level * interpolate(fr, [durationInFrames - 75, durationInFrames - 5], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        />
      )}
      {voiceover && <Audio src={staticFile('voiceover.mp3')} />}
    </>
  );
};

export const KokuDemo: React.FC<Props> = (props) => <Film scenes={DEMO} {...props} />;
export const KokuPromo: React.FC<Props> = (props) => <Film scenes={PROMO} {...props} />;

export const Root: React.FC = () => (
  <>
    <Composition id="KokuDemo" component={KokuDemo} durationInFrames={total(DEMO)} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ music: true, voiceover: false }} />
    <Composition id="KokuPromo" component={KokuPromo} durationInFrames={total(PROMO)} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ music: true, voiceover: false }} />
  </>
);
