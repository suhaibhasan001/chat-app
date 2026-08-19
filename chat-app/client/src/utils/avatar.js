// A small, warm-toned palette used to consistently color each user's avatar.
const AVATAR_COLORS = [
  '#7a7af8', // indigo
  '#2bd9c9', // teal
  '#f2a154', // amber
  '#f2708a', // pink
  '#5fc0f2', // sky
  '#a3e635', // lime
  '#f26d5b', // coral
  '#c084fc', // violet
];

export function getAvatarColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

export function getInitials(name = '') {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
