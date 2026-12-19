import { cn } from '../../lib/utils';

const HUES = [250, 200, 330, 160, 30, 280, 190, 10];

function hueFor(seed = '') {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

/** Initials avatar with a stable colour per user. */
export default function Avatar({ user, size = 'md', className }) {
  const sizes = { xs: 'size-5 text-[9px]', sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-10 text-sm' };
  if (!user) {
    return (
      <span
        className={cn('inline-flex shrink-0 rounded-full border border-dashed border-line-strong', sizes[size], className)}
        title="Unassigned"
        aria-label="Unassigned"
      />
    );
  }
  const hue = hueFor(user._id || user.name);
  return (
    <span
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold', sizes[size], className)}
      style={{ backgroundColor: `hsl(${hue} 85% 91%)`, color: `hsl(${hue} 55% 30%)` }}
      title={user.name}
      aria-label={user.name}
    >
      {initials(user.name)}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }) {
  const shown = users.slice(0, max);
  return (
    <span className="flex -space-x-1.5">
      {shown.map((u) => (
        <Avatar key={u._id} user={u} size="sm" className="ring-2 ring-panel" />
      ))}
      {users.length > max && (
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-raised text-[10px] text-muted ring-2 ring-panel">
          +{users.length - max}
        </span>
      )}
    </span>
  );
}
