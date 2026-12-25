import { Avatar as AstryxAvatar, AvatarStatusDot } from '@astryxdesign/core/Avatar';
import { getAvatarUrl } from '../config/avatarPresets';

const SUPPORTED_NUMERIC_SIZES = [16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180];

function toAstryxSize(size) {
  if (typeof size === 'string') return size;
  return SUPPORTED_NUMERIC_SIZES.reduce((best, curr) =>
    Math.abs(curr - size) < Math.abs(best - size) ? curr : best
  );
}

/**
 * Astryx Avatar with a bundled local illustration or the user's initials.
 */
export default function Avatar({
  avatar,
  name = 'U',
  size = 36,
  isActive = false,
  tooltip = false,
  className = ''
}) {
  return (
    <AstryxAvatar
      src={getAvatarUrl(avatar) || undefined}
      name={name}
      size={toAstryxSize(size)}
      shape="circle"
      status={
        isActive
          ? <AvatarStatusDot variant="success" label="Active in app" />
          : undefined
      }
      tooltip={tooltip}
      className={className}
    />
  );
}
