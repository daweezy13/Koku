import type { RivalRank } from '../lib/rivals';
import { price, shortAddress, signedUsd, usd } from '../lib/format';

interface Props {
  ranks: RivalRank[];
  loading: boolean;
  error: string | null;
  asked: number;
  missing: string[];
}

export default function Rivals({ ranks, loading, error, asked, missing }: Props) {
  if (asked === 0) {
    return (
      <section className="card rivals">
        <p className="muted">This wallet has no trades to rank yet.</p>
      </section>
    );
  }
  return (
    <section className="card rivals">
      {loading && <div className="loading inline"><span className="ruler"><i /><i /><i /><i /><i /></span><span>Loading leaderboards…</span></div>}
      {!loading && error && <p className="muted">Couldn’t load the leaderboards right now. {error}</p>}
      {!loading && !error && ranks.length === 0 && (
        <p className="muted">None of your coins have a leaderboard yet. Coingecko only ranks traders on some tokens, mostly ones launched since September 2023.</p>
      )}
      {ranks.length > 0 && (
        <p className="rival-key">
          <span>The dot is your entry price among the top traders’ entries.</span>
          <span className="rival-key-scale"><i className="up">Cheaper</i><i className="down">Pricier</i></span>
        </p>
      )}
      {ranks.length > 0 && (
        <div className="rival-list">
          {ranks.map((r) => <RivalRow key={r.mint} r={r} />)}
        </div>
      )}
      {!loading && (ranks.length > 0 || missing.length > 0) && (
        <p className="footnote">
          Your {asked} biggest coins by amount bought, excluding SOL and stablecoins.
          {missing.length > 0 && ` Coingecko has no leaderboard for ${missing.join(', ')}.`}
          {' '}Entry prices more than 10x away from the top traders’ median are excluded.
        </p>
      )}
    </section>
  );
}

function RivalRow({ r }: { r: RivalRank }) {
  const inTop = r.inTop;
  const profitable = (r.myRealizedUsd ?? 0) > 0;
  const leader = r.profitRank === 1;
  const cheaperShare = r.cheaperThan !== null && r.buyersCompared > 0 ? r.cheaperThan / r.buyersCompared : null;
  const bestName = r.best ? (r.best.label ?? shortAddress(r.best.address)) : null;
  return (
    <div className="rival">
      <div className="rival-head">
        <span className="sym">{r.symbol}</span>
        <span className={`rank ${inTop && profitable ? 'up' : ''}`}>
          {r.profitRank === null ? 'Unranked' : inTop ? `#${r.profitRank} of ${r.listSize}` : `Outside the top ${r.listSize}`}
        </span>
      </div>
      <div className="rival-bar" aria-hidden="true">
        {cheaperShare !== null && <span style={{ left: `${(1 - cheaperShare) * 100}%` }} />}
      </div>
      <p className="rival-line">
        {cheaperShare !== null
          ? <>You paid {price(r.myAvgBuyUsd)} per token versus a median of {price(r.medianAvgBuyUsd)}, cheaper than <b>{r.cheaperThan}</b> of {r.buyersCompared} top traders.</>
          : <>No buy price on record.</>}
        {' '}You realized <b className={(r.myRealizedUsd ?? 0) >= 0 ? 'up' : 'down'}>{signedUsd(r.myRealizedUsd)}</b>
        {leader && inTop ? <>, more than any other top trader</> : bestName && r.best?.realizedUsd !== null && <>; the top trader, {bestName}, made <b>{usd(r.best!.realizedUsd, { compact: true })}</b></>}.
      </p>
    </div>
  );
}
