/**
 * ScoreGauge — the dashboard's signature element.
 *
 * Renders an underprice score (0-100) as a driven survey stake: a vertical
 * post with a flag whose fill rises with the score, plus the numeric readout.
 * Higher score = deeper discount = a more prominent orange flag.
 */
import { scoreBand } from "@/utils/formatters";

const BAND_COLOR: Record<ReturnType<typeof scoreBand>, string> = {
  hot: "#D9633B", // stake
  good: "#B84E2A", // stake.deep
  fair: "#5B7B7A", // sky
  low: "#6E6B5C", // ink.faint
};

const BAND_LABEL: Record<ReturnType<typeof scoreBand>, string> = {
  hot: "Strong buy signal",
  good: "Below market",
  fair: "Near market",
  low: "At/above market",
};

export function ScoreGauge({
  score,
  size = 56,
  showLabel = false,
}: {
  score: number;
  size?: number;
  showLabel?: boolean;
}) {
  const band = scoreBand(score);
  const color = BAND_COLOR[band];
  // Flag fill height as a fraction of the post.
  const fill = Math.max(0, Math.min(100, score)) / 100;
  const postX = size * 0.28;
  const postTop = size * 0.1;
  const postBottom = size * 0.9;
  const flagW = size * 0.5;
  const flagFullH = size * 0.5;
  const flagH = flagFullH * (0.35 + 0.65 * fill); // never empty; min nub

  return (
    <div className="flex items-center gap-2">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Underprice score ${Math.round(score)} of 100, ${BAND_LABEL[band]}`}
      >
        {/* ground line */}
        <line
          x1={size * 0.12}
          y1={postBottom}
          x2={size * 0.88}
          y2={postBottom}
          stroke="#D8D0BC"
          strokeWidth={1.5}
        />
        {/* post */}
        <line
          x1={postX}
          y1={postTop}
          x2={postX}
          y2={postBottom}
          stroke="#3A3A30"
          strokeWidth={2}
          strokeLinecap="round"
        />
        {/* flag — anchored at the top of the post, growing downward */}
        <path
          d={`M ${postX} ${postTop}
              L ${postX + flagW} ${postTop + flagH * 0.4}
              L ${postX} ${postTop + flagH}
              Z`}
          fill={color}
        />
      </svg>
      <div className="leading-tight">
        <div className="readout text-lg font-bold" style={{ color }}>
          {Math.round(score)}
        </div>
        {showLabel && (
          <div className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
            {BAND_LABEL[band]}
          </div>
        )}
      </div>
    </div>
  );
}
