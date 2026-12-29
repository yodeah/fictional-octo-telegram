import art from './art/guide/gloam-ranks.webp';

/** The atlas runs left to right, five shields per row. */
export function RankEmblem({ rank }: { rank: number }) {
  const index = rank - 1;
  return <span className="rank-emblem" aria-hidden="true" style={{
    backgroundImage: `url("${art}")`,
    backgroundPosition: `${index % 5 * 25}% ${index < 5 ? 0 : 100}%`
  }} />;
}
