import { glow } from './glow';

export function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  accent = 'var(--accent-data)',
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="card-glow kpi" style={{ ...glow(accent) }}>
      <div className="row" style={{ alignItems: 'center' }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            background: 'color-mix(in srgb, var(--accent-data) 12%, var(--surface))',
            border: '1px solid color-mix(in srgb, var(--accent-data) 35%, var(--border))',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: accent,
          }}
        >
          <Icon size={14} />
        </div>
      </div>
      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div className="num" style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
