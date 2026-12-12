import type { RivalRank } from '../lib/rivals';
import { shortAddress, signedUsd, usd } from '../lib/format';

interface Props {
  ranks: RivalRank[];
  loading: boolean;
  error: string | null;
  asked: number;
}

export default function Rivals({ ranks, loading, error, asked }: Props) {
  if (asked === 0) return null;
  return (
    <section className="card rivals">
      <header className="card-head">
        <h2>You vs the top traders</h2>
        <p>Ranked against the 50 most profitable wallets on each coin you traded</p>
      </header>
      {loading && <div className="loading inline"><span className="ruler"><i /><i /><i /><i /><i /></span><span>Pulling each coin’s leaderboard…</span></div>}
      {!loading && error && <p className="muted">Couldn’t load the leaderboards right now. {error}</p>}
      {!loading && !error && ranks.length === 0 && (
        <p className="muted">None of your coins have a leaderboard yet. Coingecko ranks traders on tokens launched since September 2023, not stablecoins or SOL.</p>
      )}
      {ranks.length > 0 && (
        <div className="rival-list">
          {ranks.map((r) => <RivalRow key={r.mint} r={r} />)}
        </div>
      )}
    </section>
  );
}

function RivalRow({ r }: { r: RivalRank }) {
  const inTop = r.profitRank !== null && r.profitRank <= r.field - 1 && r.profitRank <= 50;
  const cheaperShare = r.cheaperThan !== null && r.buyersCompared > 0 ? r.cheaperThan / r.buyersCompared : null;
  const bestName = r.best ? (r.best.label ?? shortAddress(r.best.address)) : null;
  return (
    <div className="rival">
      <div className="rival-head">
        <span className="sym">{r.symbol}</span>
        <span className={`rank ${inTop ? 'up' : ''}`}>
          {r.profitRank === null ? 'Unranked' : inTop ? `#${r.profitRank} of ${r.field}` : `Outside the top ${r.field - 1}`}
        </span>
      </div>
      <div className="rival-bar" aria-hidden="true">
        {cheaperShare !== null && <span style={{ left: `${(1 - cheaperShare) * 100}%` }} />}
      </div>
      <p className="rival-line">
        {cheaperShare !== null
          ? <>You paid {usd(r.myAvgBuyUsd)} a token, cheaper than <b>{r.cheaperThan}</b> of the top {r.buyersCompared}.</>
          : <>No buy price on record for you.</>}
        {' '}You realized <b className={(r.myRealizedUsd ?? 0) >= 0 ? 'up' : 'down'}>{signedUsd(r.myRealizedUsd)}</b>
        {bestName && r.best?.realizedUsd !== null && <>; the leader, {bestName}, took <b>{usd(r.best!.realizedUsd, { compact: true })}</b></>}.
      </p>
    </div>
  );
}
