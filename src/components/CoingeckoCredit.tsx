export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api/?utm_source=koku&utm_medium=referral';
export const COINGECKO_SYMBOL = '/brand/coingecko-symbol.png';

/** Coingecko's data credit, with their official symbol, linked to their API page. */
export function CoingeckoCredit({ inline = false }: { inline?: boolean }) {
  return (
    <a
      className={inline ? 'cg-credit is-inline' : 'cg-credit'}
      href={COINGECKO_API_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <img src={COINGECKO_SYMBOL} width={inline ? 14 : 18} height={inline ? 14 : 18} alt="Coingecko" />
      <span>Data by Coingecko API</span>
    </a>
  );
}
