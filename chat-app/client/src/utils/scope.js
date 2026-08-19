// A "scope" is either a public room ({ type: 'room', roomId }) or a DM
// ({ type: 'dm', withUser }). scopeKey() mirrors the server's convention so
// client-side lookups (messages, typing users) line up with server events.
export function scopeKey(scope, ownUsername) {
  if (!scope) return null;
  if (scope.type === 'room') return `room:${scope.roomId}`;
  if (scope.type === 'dm') {
    return `dm:${[ownUsername, scope.withUser].sort((a, b) => a.localeCompare(b)).join('|')}`;
  }
  return null;
}

export function scopesEqual(a, b) {
  if (!a || !b) return a === b;
  if (a.type !== b.type) return false;
  return a.type === 'room' ? a.roomId === b.roomId : a.withUser === b.withUser;
}
