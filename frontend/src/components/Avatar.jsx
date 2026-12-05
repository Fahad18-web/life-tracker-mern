import { Avatar as AstryxAvatar } from '@astryxdesign/core/Avatar';
import { getAvatarUrl } from '../config/avatarPresets';

const SUPPORTED_NUMERIC_SIZES = [16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180];

function toAstryxSize(size) {
  if (typeof size === 'string') return size;
  return SUPPORTED_NUMERIC_SIZES.reduce((best, curr) =>
    Math.abs(curr - size) < Math.abs(best - size) ? curr : best
  );
}

/**
 * DiceBear human avatar or initials fallback, powered by Astryx Avatar.
 * `avatar` = preset id from AVATAR_PRESETS (e.g. "alex"), or null.
 */
export default function Avatar({
  avatar,
  name = 'U',
  size = 36,
  tooltip = false,
  className = ''
}) {
  const url = getAvatarUrl(avatar);

  return (
    <AstryxAvatar
      src={url || undefined}
      name={name}
      size={toAstryxSize(size)}
      shape="circle"
      tooltip={tooltip}
      className={className}
    />
  );
}
