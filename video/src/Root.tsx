import React from 'react';
import { Composition } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { Em, ScreenScene } from './components';
import { HowItWorks, Intro, Outro, Question, RaceTitle } from './scenes/Titles';
import { FPS, HEIGHT, WIDTH } from './theme';

const T = 15; // frames each crossfade overlaps

type Scene = { id: string; frames: number; node: React.ReactNode };

// Screenshot coordinates below are in pixels of the 1405 x 848 captures in public/screens.
const SCENES: Scene[] = [
  { id: 'intro', frames: 120, node: <Intro /> },
  { id: 'question', frames: 150, node: <Question /> },
  { id: 'promise', frames: 190, node: <RaceTitle /> },
  {
    id: 'landing',
    frames: 180,
    node: (
      <ScreenScene
        tab={null}
        src="01-landing.jpg"
        eyebrow="Start"
        title={<>Paste any wallet, or sign in with <Em>yours</Em>.</>}
        body="One free signature proves the wallet is yours. Koku never asks for a transaction."
        cams={[{ at: 0, x: 702, y: 424, z: 1 }, { at: 170, x: 702, y: 470, z: 1.2 }]}
        highlights={[{ x: 485, y: 581, w: 436, h: 52, from: 60 }]}
      />
    ),
  },
  {
    id: 'overview',
    frames: 300,
    node: (
      <ScreenScene
        tab="Overview"
        src="02-overview.jpg"
        eyebrow="Overview"
        title={<>A plain verdict, not a wall of <Em>numbers</Em>.</>}
        body="Over 90 days this wallet lost 35.5%. It beat Bitcoin, but trailed gold and the S&P 500."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 80, x: 480, y: 410, z: 1.55 },
          { at: 170, x: 480, y: 410, z: 1.55 },
          { at: 250, x: 700, y: 715, z: 1.3 },
        ]}
        highlights={[
          { x: 185, y: 385, w: 590, h: 70, from: 95, to: 175 },
          { x: 525, y: 600, w: 355, h: 238, from: 235 },
        ]}
      />
    ),
  },
  {
    id: 'share',
    frames: 210,
    node: (
      <ScreenScene
        tab="Overview"
        src="03-share.jpg"
        eyebrow="Share"
        title={<>A scorecard worth <Em>posting</Em>.</>}
        body="Copy it or post it on X. It shows numbers only, never your wallet address."
        cams={[{ at: 0, x: 710, y: 424, z: 1 }, { at: 110, x: 710, y: 400, z: 1.4 }]}
        highlights={[{ x: 360, y: 186, w: 700, h: 367, from: 120 }]}
      />
    ),
  },
  {
    id: 'holdings',
    frames: 240,
    node: (
      <ScreenScene
        tab="Holdings"
        src="04-holdings.jpg"
        eyebrow="Holdings"
        title={<>Every position, and what your trades <Em>made</Em>.</>}
        body="Realized PnL and best trades come straight from Coingecko’s onchain data."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 100, x: 980, y: 490, z: 1.5 },
          { at: 230, x: 980, y: 490, z: 1.5 },
        ]}
        highlights={[{ x: 735, y: 338, w: 495, h: 255, from: 110 }]}
      />
    ),
  },
  {
    id: 'holdings-detail',
    frames: 270,
    node: (
      <ScreenScene
        tab="Holdings"
        src="05-holdings-detail.jpg"
        eyebrow="Holdings"
        title={<>Tap a coin to see your <Em>entry</Em>.</>}
        body="Average buy, price now, return since your buys, and the buys on the chart. Each coin is tagged by type."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 100, x: 880, y: 400, z: 1.4 },
          { at: 260, x: 880, y: 400, z: 1.4 },
        ]}
        highlights={[
          { x: 541, y: 48, w: 688, h: 58, from: 20, to: 70 },
          { x: 563, y: 362, w: 642, h: 160, from: 130 },
        ]}
      />
    ),
  },
  {
    id: 'race',
    frames: 300,
    node: (
      <ScreenScene
        tab="Benchmarks"
        src="06-race.jpg"
        eyebrow="Benchmarks"
        title={<>$100 in each. Who <Em>wins</Em>?</>}
        body="Your portfolio races gold, Bitcoin and the S&P 500, over anything from 30 days to a year."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 110, x: 702, y: 600, z: 1.3 },
          { at: 290, x: 960, y: 640, z: 1.6 },
        ]}
        highlights={[
          { x: 178, y: 415, w: 365, h: 30, from: 40, to: 110 },
          { x: 1077, y: 303, w: 172, h: 34, from: 140, to: 200 },
        ]}
      />
    ),
  },
  {
    id: 'standings',
    frames: 210,
    node: (
      <ScreenScene
        tab="Benchmarks"
        src="07-standings.jpg"
        eyebrow="Benchmarks"
        title={<>Add a friend, or a famous trader, to the <Em>race</Em>.</>}
        body="Paste any Solana wallet. It’s measured exactly like yours."
        cams={[{ at: 0, x: 702, y: 424, z: 1 }, { at: 110, x: 702, y: 420, z: 1.3 }]}
        highlights={[
          { x: 178, y: 406, w: 1050, h: 36, from: 40, to: 120 },
          { x: 178, y: 498, w: 1050, h: 36, from: 130 },
        ]}
      />
    ),
  },
  {
    id: 'risk',
    frames: 240,
    node: (
      <ScreenScene
        tab="Benchmarks"
        src="08-risk.jpg"
        eyebrow="Benchmarks"
        title={<>Return is only half the <Em>story</Em>.</>}
        body="Volatility, worst drop, Sharpe and worst day side by side, plus what drove the return."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 100, x: 450, y: 340, z: 1.55 },
          { at: 160, x: 450, y: 340, z: 1.55 },
          { at: 230, x: 1000, y: 280, z: 1.5 },
        ]}
        highlights={[
          { x: 178, y: 242, w: 545, h: 200, from: 100, to: 165 },
          { x: 788, y: 210, w: 440, h: 115, from: 200 },
        ]}
      />
    ),
  },
  {
    id: 'exits',
    frames: 270,
    node: (
      <ScreenScene
        tab="Exits"
        src="09-exits.jpg"
        eyebrow="Exits"
        title={<>Did selling actually <Em>help</Em>?</>}
        body="Every coin you sold, valued today and at its later peak. This wallet’s exits saved it $1,073."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 100, x: 560, y: 400, z: 1.4 },
          { at: 160, x: 560, y: 400, z: 1.4 },
          { at: 250, x: 702, y: 720, z: 1.4 },
        ]}
        highlights={[
          { x: 178, y: 362, w: 760, h: 88, from: 90, to: 165 },
          { x: 178, y: 620, w: 1050, h: 228, from: 215 },
        ]}
      />
    ),
  },
  {
    id: 'leaderboard',
    frames: 270,
    node: (
      <ScreenScene
        tab="Leaderboard"
        src="10-leaderboard.jpg"
        eyebrow="Leaderboard"
        title={<>You vs the top 50 traders on your <Em>coins</Em>.</>}
        body="See where your entry price lands among the most profitable wallets, coin by coin."
        cams={[
          { at: 0, x: 702, y: 424, z: 1 },
          { at: 100, x: 400, y: 420, z: 1.6 },
          { at: 160, x: 400, y: 420, z: 1.6 },
          { at: 250, x: 1040, y: 420, z: 1.6 },
        ]}
        highlights={[
          { x: 178, y: 333, w: 341, h: 158, from: 95, to: 165 },
          { x: 886, y: 333, w: 341, h: 158, from: 225 },
        ]}
      />
    ),
  },
  { id: 'how', frames: 270, node: <HowItWorks /> },
  { id: 'outro', frames: 240, node: <Outro /> },
];

export const TOTAL_FRAMES = SCENES.reduce((sum, s) => sum + s.frames, 0) - T * (SCENES.length - 1);

export const KokuDemo: React.FC = () => (
  <TransitionSeries>
    {SCENES.flatMap((s, i) => {
      const seq = (
        <TransitionSeries.Sequence key={s.id} durationInFrames={s.frames}>
          {s.node}
        </TransitionSeries.Sequence>
      );
      if (i === SCENES.length - 1) return [seq];
      return [
        seq,
        <TransitionSeries.Transition key={`${s.id}-t`} presentation={fade()} timing={linearTiming({ durationInFrames: T })} />,
      ];
    })}
  </TransitionSeries>
);

export const Root: React.FC = () => (
  <Composition id="KokuDemo" component={KokuDemo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
