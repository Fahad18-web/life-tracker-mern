import { Avatar as AstryxAvatar } from '@astryxdesign/core/Avatar';
import { AVATAR_PRESETS } from '../config/avatarPresets';

const SUPPORTED_NUMERIC_SIZES = [16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180];

function toAstryxSize(size) {
  if (typeof size === 'string') return size;
  return SUPPORTED_NUMERIC_SIZES.reduce((best, curr) =>
    Math.abs(curr - size) < Math.abs(best - size) ? curr : best
  );
}

/**
 * Astryx initials avatar. A selected preset supplies the displayed initials;
 * without one, the user's name is used.
 */
export default function Avatar({
  avatar,
  name = 'U',
  size = 36,
  tooltip = false,
  className = ''
}) {
  const preset = AVATAR_PRESETS.find((item) => item.id === avatar);

  return (
    <AstryxAvatar
      name={preset?.label || name}
      size={toAstryxSize(size)}
      shape="circle"
      tooltip={tooltip}
      className={className}
    />
  );
}
