export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api/?utm_source=koku&utm_medium=referral';
export const COINGECKO_SYMBOL = '/brand/coingecko-symbol.png';

/** Coingecko's data credit: "Data by" and their official symbol, linked to their API page. */
export function CoingeckoCredit({ inline = false }: { inline?: boolean }) {
  const size = inline ? 14 : 16;
  return (
    <a
      className={inline ? 'cg-credit is-inline' : 'cg-credit'}
      href={COINGECKO_API_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Data by Coingecko API"
      title="Data by Coingecko API"
    >
      <span>Data by</span>
      <img src={COINGECKO_SYMBOL} width={size} height={size} alt="Coingecko" />
    </a>
  );
}
