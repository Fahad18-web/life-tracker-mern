import { Check, Circle } from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { getPasswordStrength, MIN_PASSWORD_LENGTH } from '../utils/passwordStrength';

export default function PasswordStrength({ password }) {
  const { score, label, checks } = getPasswordStrength(password);

  if (!password) return null;

  const strengthVariant =
    score < 2 ? 'error' : score === 2 ? 'warning' : 'success';

  const rules = [
    { ok: checks.length, text: `${MIN_PASSWORD_LENGTH}+ characters` },
    { ok: checks.letter, text: 'Letter' },
    { ok: checks.number, text: 'Number' },
    { ok: checks.special, text: 'Symbol (optional)' }
  ];

  return (
    <div className="mt-3 min-w-0 space-y-2.5" aria-live="polite">
      <ProgressBar
        value={score}
        max={4}
        label="Password strength"
        isLabelHidden
        variant={strengthVariant}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={strengthVariant} label={label} />
        <p className="text-xs text-[var(--color-text-muted)]">
          Min {MIN_PASSWORD_LENGTH} chars · letter + number
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-1 text-xs text-[var(--color-text-muted)] sm:grid-cols-2">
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
