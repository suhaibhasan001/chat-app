import { useEffect, useRef, useState } from 'react';
import { getAvatarColor, getInitials, formatTime } from '../utils/avatar';

function Attachment({ message }) {
  if (!message.fileUrl) return null;
  const isImage = message.fileType?.startsWith('image/');

  if (isImage) {
    return (
      <a href={message.fileUrl} target="_blank" rel="noreferrer" className="attachment-image-link">
        <img src={message.fileUrl} alt={message.fileName || 'shared image'} className="attachment-image" />
      </a>
    );
  }

  return (
    <a href={message.fileUrl} target="_blank" rel="noreferrer" className="attachment-file">
      <span className="attachment-file-icon">📎</span>
      <span className="attachment-file-name">{message.fileName || 'Download file'}</span>
    </a>
  );
}

function ReplyPreview({ original }) {
  if (!original) return null;
  const snippet = original.text || (original.fileUrl ? `📎 ${original.fileName || 'Attachment'}` : '');
  return (
    <div className="reply-preview">
      <span className="reply-preview-author">{original.sender}</span>
      <span className="reply-preview-text">{snippet}</span>
    </div>
  );
}

function ReactionsRow({ message, currentUser, onReact }) {
  const entries = Object.entries(message.reactions || {});
  return (
    <div className="reactions-row">
      {entries.map(([emoji, users]) => (
        <button
          key={emoji}
          className={`reaction-pill ${users.includes(currentUser) ? 'mine' : ''}`}
          onClick={() => onReact(message.id, emoji)}
          title={users.join(', ')}
        >
          {emoji} <span className="reaction-count">{users.length}</span>
        </button>
      ))}
    </div>
  );
}

function MessageList({ messages, currentUser, reactionEmojis, onReact, onReply }) {
  const bottomRef = useRef(null);
  const [pickerFor, setPickerFor] = useState(null);
  const messageById = Object.fromEntries(messages.map((m) => [m.id, m]));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="message-scroll" onClick={() => setPickerFor(null)}>
      {messages.length === 0 && (
        <div className="empty-state">
          <span className="empty-emoji">👋</span>
          No messages yet. Say hi!
        </div>
      )}

      {messages.map((msg) => {
        const isOwn = msg.sender === currentUser;
        const original = msg.replyTo ? messageById[msg.replyTo] : null;
        const readByOthers = (msg.readBy || []).filter((u) => u !== msg.sender);

        return (
          <div key={msg.id} className={`msg-row ${isOwn ? 'own' : ''}`}>
            <span className="avatar md" style={{ background: getAvatarColor(msg.sender) }}>
              {getInitials(msg.sender)}
            </span>
            <div className="msg-body">
              {!isOwn && (
                <div className="msg-meta">
                  <span className="msg-author">{msg.sender}</span>
                  <span className="msg-time">{formatTime(msg.createdAt)}</span>
                </div>
              )}

              <div className="bubble-wrap">
                <div className="bubble">
                  <ReplyPreview original={original} />
                  {msg.text && <div className="bubble-text">{msg.text}</div>}
                  <Attachment message={msg} />
                </div>

                <div className="msg-hover-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="hover-action-btn"
                    title="React"
                    onClick={() => setPickerFor(pickerFor === msg.id ? null : msg.id)}
                  >
                    🙂
                  </button>
                  <button className="hover-action-btn" title="Reply" onClick={() => onReply(msg)}>
                    ↩
                  </button>
                </div>

                {pickerFor === msg.id && (
                  <div className="emoji-picker" onClick={(e) => e.stopPropagation()}>
                    {reactionEmojis.map((emoji) => (
                      <button
                        key={emoji}
                        className="emoji-picker-btn"
                        onClick={() => {
                          onReact(msg.id, emoji);
                          setPickerFor(null);
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ReactionsRow message={msg} currentUser={currentUser} onReact={onReact} />

              <div className="msg-meta">
                {isOwn && <span className="msg-time">{formatTime(msg.createdAt)}</span>}
                {isOwn && (
                  <span className={`read-tick ${readByOthers.length > 0 ? 'read' : ''}`}>
                    {readByOthers.length > 0 ? '✓✓' : '✓'}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}

export default MessageList;
