export const initialChatState = {
  rooms: [],
  reactionEmojis: [],
  onlineUsers: [],
  activeScope: null, // { type: 'room', roomId } | { type: 'dm', withUser }
  scopeData: {}, // scopeKey -> { messages: [] }
  typingByScope: {}, // scopeKey -> [usernames]
  toasts: [] // [{ id, text }]
};

function ensureScope(scopeData, scopeKey) {
  if (scopeData[scopeKey]) return scopeData;
  return { ...scopeData, [scopeKey]: { messages: [] } };
}

export function chatReducer(state, action) {
  switch (action.type) {
    case 'WELCOME':
      return { ...state, rooms: action.payload.rooms, reactionEmojis: action.payload.reactionEmojis };

    case 'SET_USER_LIST':
      return { ...state, onlineUsers: action.payload };

    case 'SET_ACTIVE_SCOPE':
      return { ...state, activeScope: action.payload };

    case 'SET_HISTORY': {
      const { scopeKey, messages } = action.payload;
      const scopeData = ensureScope(state.scopeData, scopeKey);
      return { ...state, scopeData: { ...scopeData, [scopeKey]: { messages } } };
    }

    case 'ADD_MESSAGE': {
      const { scopeKey, message } = action.payload;
      const scopeData = ensureScope(state.scopeData, scopeKey);
      const existing = scopeData[scopeKey].messages;
      if (existing.some((m) => m.id === message.id)) return { ...state, scopeData };
      return {
        ...state,
        scopeData: { ...scopeData, [scopeKey]: { messages: [...existing, message] } }
      };
    }

    case 'UPDATE_REACTIONS': {
      const { scopeKey, messageId, reactions } = action.payload;
      const scopeData = ensureScope(state.scopeData, scopeKey);
      const messages = scopeData[scopeKey].messages.map((m) =>
        m.id === messageId ? { ...m, reactions } : m
      );
      return { ...state, scopeData: { ...scopeData, [scopeKey]: { messages } } };
    }

    case 'UPDATE_READ': {
      const { scopeKey, messageId, readBy } = action.payload;
      const scopeData = ensureScope(state.scopeData, scopeKey);
      const messages = scopeData[scopeKey].messages.map((m) =>
        m.id === messageId ? { ...m, readBy } : m
      );
      return { ...state, scopeData: { ...scopeData, [scopeKey]: { messages } } };
    }

    case 'USER_TYPING': {
      const { scopeKey, username } = action.payload;
      const current = state.typingByScope[scopeKey] || [];
      if (current.includes(username)) return state;
      return { ...state, typingByScope: { ...state.typingByScope, [scopeKey]: [...current, username] } };
    }

    case 'USER_STOPPED_TYPING': {
      const { scopeKey, username } = action.payload;
      const current = state.typingByScope[scopeKey] || [];
      return {
        ...state,
        typingByScope: { ...state.typingByScope, [scopeKey]: current.filter((u) => u !== username) }
      };
    }

    case 'ADD_TOAST':
      return { ...state, toasts: [...state.toasts, action.payload] };

    case 'REMOVE_TOAST':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.payload) };

    case 'RESET':
      return initialChatState;

    default:
      return state;
  }
}
