import { Check, Circle } from 'lucide-react';
import { getPasswordStrength, MIN_PASSWORD_LENGTH } from '../utils/passwordStrength';

export default function PasswordStrength({ password }) {
  const { score, label, color, checks } = getPasswordStrength(password);

  if (!password) return null;

  const rules = [
    { ok: checks.length, text: `${MIN_PASSWORD_LENGTH}+ characters` },
    { ok: checks.letter, text: 'Letter' },
    { ok: checks.number, text: 'Number' },
    { ok: checks.special, text: 'Symbol (optional)' }
  ];

  return (
    <div className="mt-2.5 space-y-2" aria-live="polite">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-1.5 flex-1 rounded-full transition-colors"
            style={{
              background: i < score ? color : 'var(--color-border)'
            }}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium" style={{ color }}>
          {label}
        </p>
        <p className="text-[11px] text-[var(--color-text-muted)]">
          Min {MIN_PASSWORD_LENGTH} chars · letter + number
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-1 text-[11px] text-[var(--color-text-muted)]">
        {rules.map(({ ok, text }) => (
          <li
            key={text}
            className={`flex items-center gap-1.5 ${ok ? 'text-[var(--color-success)]' : ''}`}
          >
            {ok ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
