import { SEVERITY_LABELS, STATUS_LABELS } from '../utils/workflow.js';

// Hand-built charts: CSS bars for severity, an SVG donut for status.
// No chart library, so every number below is easy to explain.

// Horizontal bars, width proportional to the biggest value.
export function SeverityBars({ breakdown = {} }) {
  const entries = ['critical', 'high', 'medium', 'low'].map((key) => ({
    key,
    label: SEVERITY_LABELS[key],
    value: breakdown[key] || 0,
  }));
  const max = Math.max(1, ...entries.map((entry) => entry.value));
  return (
    <div className="bar-chart">
      {entries.map((entry) => (
        <div key={entry.key} className="bar-row">
          <span className="bar-label">{entry.label}</span>
          <span className="bar-track">
            <span
              className={`bar-fill severity-fill-${entry.key}`}
              style={{ width: `${(entry.value / max) * 100}%` }}
            />
          </span>
          <span className="bar-value">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

const STATUS_COLOURS = {
  open: '#4cc2ff',
  in_progress: '#f5b544',
  resolved: '#3ddc97',
  verified: '#8b7cf6',
};

// Donut: each status is one arc of a circle. strokeDasharray sets the arc
// length, strokeDashoffset rotates it to start where the previous arc ended.
export function StatusDonut({ breakdown = {} }) {
  const entries = ['open', 'in_progress', 'resolved', 'verified'].map((key) => ({
    key,
    label: STATUS_LABELS[key],
    value: breakdown[key] || 0,
  }));
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let consumed = 0;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label="Bugs by status">
        <circle cx="70" cy="70" r={radius} className="donut-track" />
        {total > 0 &&
          entries.map((entry) => {
            const fraction = entry.value / total;
            const dash = fraction * circumference;
            const offset = -consumed * circumference;
            consumed += fraction;
            return (
              <circle
                key={entry.key}
                cx="70"
                cy="70"
                r={radius}
                className="donut-arc"
                stroke={STATUS_COLOURS[entry.key]}
                strokeDasharray={`${Math.max(dash - 2, 0)} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
        <text x="70" y="68" textAnchor="middle" className="donut-total">{total}</text>
        <text x="70" y="86" textAnchor="middle" className="donut-caption">bugs</text>
      </svg>
      <ul className="donut-legend">
        {entries.map((entry) => (
          <li key={entry.key}>
            <span className="legend-dot" style={{ background: STATUS_COLOURS[entry.key] }} />
            {entry.label}
            <strong>{entry.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
