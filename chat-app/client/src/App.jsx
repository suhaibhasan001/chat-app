import { useState, useEffect, useReducer, useCallback, useRef } from 'react';
import { useSocket } from './hooks/useSocket';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import MessageList from './components/MessageList';
import MessageInput from './components/MessageInput';
import TypingIndicator from './components/TypingIndicator';
import { chatReducer, initialChatState } from './reducers/chatReducer';
import { getAvatarColor, getInitials } from './utils/avatar';
import { scopeKey } from './utils/scope';
import { getToken, getStoredUsername, saveSession, clearSession } from './utils/authStorage';
import { uploadFile } from './api';
import './App.css';

function App() {
  const [token, setToken] = useState(getToken);
  const [username, setUsername] = useState(getStoredUsername);
  const { socket, isConnected, connectError, authError } = useSocket(token);
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [replyTarget, setReplyTarget] = useState(null);
  const [uploading, setUploading] = useState(false);
  const toastTimers = useRef({});

  const activeKey = scopeKey(state.activeScope, username);

  // ---------- Auth ----------
  const handleAuthed = (newToken, confirmedUsername) => {
    saveSession(newToken, confirmedUsername);
    setToken(newToken);
    setUsername(confirmedUsername);
  };

  const handleLogout = () => {
    clearSession();
    setToken(null);
    setUsername(null);
    setReplyTarget(null);
    dispatch({ type: 'RESET' });
  };

  // Force logout if the server rejects our token (expired/invalid). This
  // effect reacts to an external system telling us the token is no longer
  // valid, so a setState call here is the intended pattern.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (authError) handleLogout();
  }, [authError]);

  // ---------- Scope selection ----------
  const scopePayload = (scope) =>
    scope.type === 'room' ? { type: 'room', roomId: scope.roomId } : { type: 'dm', withUser: scope.withUser };

  const selectScope = useCallback(
    (scope) => {
      dispatch({ type: 'SET_ACTIVE_SCOPE', payload: scope });
      setReplyTarget(null);
      socket?.emit('openScope', scopePayload(scope));
    },
    [socket]
  );

  const handleSelectRoom = (roomId) => selectScope({ type: 'room', roomId });
  const handleSelectDM = (withUser) => selectScope({ type: 'dm', withUser });

  // ---------- Sending ----------
  const handleSend = (text) => {
    if (!socket || !state.activeScope) return;
    socket.emit('sendMessage', {
      ...scopePayload(state.activeScope),
      text,
      replyTo: replyTarget?.id
    });
    setReplyTarget(null);
  };

  const handleUploadFile = async (file) => {
    if (!state.activeScope) return;
    setUploading(true);
    try {
      const uploaded = await uploadFile(file, token);
      socket.emit('sendMessage', {
        ...scopePayload(state.activeScope),
        file: uploaded,
        replyTo: replyTarget?.id
      });
      setReplyTarget(null);
    } finally {
      setUploading(false);
    }
  };

  const handleReact = (messageId, emoji) => {
    socket?.emit('addReaction', { messageId, emoji });
  };

  const handleTyping = () => {
    if (state.activeScope) socket?.emit('typing', scopePayload(state.activeScope));
  };
  const handleStopTyping = () => {
    if (state.activeScope) socket?.emit('stopTyping', scopePayload(state.activeScope));
  };

  // ---------- Toasts (join/leave) ----------
  const pushToast = useCallback((text) => {
    const id = Date.now() + Math.random();
    dispatch({ type: 'ADD_TOAST', payload: { id, text } });
    toastTimers.current[id] = setTimeout(() => {
      dispatch({ type: 'REMOVE_TOAST', payload: id });
      delete toastTimers.current[id];
    }, 3000);
  }, []);

  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  // ---------- Socket event wiring ----------
  useEffect(() => {
    if (!socket) return;

    socket.on('welcome', (payload) => {
      dispatch({ type: 'WELCOME', payload });
    });

    socket.on('userList', (users) => dispatch({ type: 'SET_USER_LIST', payload: users }));

    socket.on('scopeHistory', ({ scope, messages }) =>
      dispatch({ type: 'SET_HISTORY', payload: { scopeKey: scope, messages } })
    );

    socket.on('newMessage', (message) =>
      dispatch({ type: 'ADD_MESSAGE', payload: { scopeKey: message.scope, message } })
    );

    socket.on('reactionUpdated', ({ scope, messageId, reactions }) =>
      dispatch({ type: 'UPDATE_REACTIONS', payload: { scopeKey: scope, messageId, reactions } })
    );

    socket.on('readReceipt', ({ scope, messageId, readBy }) =>
      dispatch({ type: 'UPDATE_READ', payload: { scopeKey: scope, messageId, readBy } })
    );

    socket.on('userTyping', ({ scope, username: who }) =>
      dispatch({ type: 'USER_TYPING', payload: { scopeKey: scope, username: who } })
    );
    socket.on('userStoppedTyping', ({ scope, username: who }) =>
      dispatch({ type: 'USER_STOPPED_TYPING', payload: { scopeKey: scope, username: who } })
    );

    socket.on('userJoined', (who) => pushToast(`${who} joined`));
    socket.on('userLeft', (who) => pushToast(`${who} left`));

    return () => {
      socket.off('welcome');
      socket.off('userList');
      socket.off('scopeHistory');
      socket.off('newMessage');
      socket.off('reactionUpdated');
      socket.off('readReceipt');
      socket.off('userTyping');
      socket.off('userStoppedTyping');
      socket.off('userJoined');
      socket.off('userLeft');
    };
  }, [socket, pushToast]);

  // Once rooms arrive, default into the first room if nothing is active yet.
  // Picking a default scope on first server data is a one-time sync, not a
  // reaction loop, so the setState-in-effect warning doesn't apply here.
  useEffect(() => {
    if (state.rooms.length > 0 && !state.activeScope) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      handleSelectRoom(state.rooms[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.rooms]);

  // Mark messages as read whenever we're looking at a scope and its messages change
  const activeMessageCount = state.scopeData[activeKey]?.messages.length || 0;
  useEffect(() => {
    if (!socket || !state.activeScope) return;
    socket.emit('markRead', scopePayload(state.activeScope));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, activeKey, activeMessageCount]);

  if (!token || !username) {
    return <AuthScreen onAuthed={handleAuthed} connectError={connectError} />;
  }

  const activeMessages = state.scopeData[activeKey]?.messages || [];
  const activeTyping = (state.typingByScope[activeKey] || []).filter((u) => u !== username);
  const activeTitle =
    state.activeScope?.type === 'room'
      ? state.rooms.find((r) => r.id === state.activeScope.roomId)?.name || ''
      : state.activeScope?.withUser || '';

  return (
    <div className="app-shell app-shell-wide">
      <div className="app-frame app-frame-wide">
        <header className="app-header">
          <div className="brand">
            <span className="brand-dot" />
            <span className="brand-name">chat</span>
          </div>
          <div className="header-right">
            <span className={`status-pill ${isConnected ? '' : 'offline'}`}>
              <span className="status-dot" />
              {isConnected ? 'Connected' : 'Offline'}
            </span>
            <span className="avatar sm" style={{ background: getAvatarColor(username) }}>
              {getInitials(username)}
            </span>
            <button className="leave-btn" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </header>

        <div className="app-body">
          <Sidebar
            rooms={state.rooms}
            onlineUsers={state.onlineUsers}
            currentUser={username}
            activeScope={state.activeScope}
            onSelectRoom={handleSelectRoom}
            onSelectDM={handleSelectDM}
          />

          <div className="chat-pane">
            <div className="chat-pane-header">
              {state.activeScope?.type === 'room' ? `# ${activeTitle}` : activeTitle}
            </div>

            <MessageList
              messages={activeMessages}
              currentUser={username}
              reactionEmojis={state.reactionEmojis}
              onReact={handleReact}
              onReply={setReplyTarget}
            />
            <TypingIndicator typingUsers={activeTyping} />
            <MessageInput
              onSend={handleSend}
              onTyping={handleTyping}
              onStopTyping={handleStopTyping}
              replyTarget={replyTarget}
              onCancelReply={() => setReplyTarget(null)}
              onUploadFile={handleUploadFile}
              uploading={uploading}
            />
          </div>
        </div>
      </div>

      <div className="toast-stack">
        {state.toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
