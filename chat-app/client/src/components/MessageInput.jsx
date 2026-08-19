import { useState, useRef } from 'react';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_FILE_MB = 8;

function MessageInput({ onSend, onTyping, onStopTyping, replyTarget, onCancelReply, onUploadFile, uploading }) {
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const fileInputRef = useRef(null);

  const handleChange = (e) => {
    setText(e.target.value);

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTyping();
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onStopTyping();
    }, 1500);
  };

  const stopTypingNow = () => {
    clearTimeout(typingTimeoutRef.current);
    isTypingRef.current = false;
    onStopTyping();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_MESSAGE_LENGTH) return;

    onSend(trimmed);
    setText('');
    stopTypingNow();
  };

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again later
    if (!file) return;

    setFileError(null);
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setFileError(`File is too big (max ${MAX_FILE_MB}MB).`);
      return;
    }
    try {
      await onUploadFile(file);
    } catch (err) {
      setFileError(err.message);
    }
  };

  return (
    <div className="composer-wrap">
      {replyTarget && (
        <div className="reply-bar">
          <div className="reply-bar-text">
            Replying to <strong>{replyTarget.sender}</strong>
            <span className="reply-bar-snippet">
              {replyTarget.text || (replyTarget.fileUrl ? `📎 ${replyTarget.fileName || 'Attachment'}` : '')}
            </span>
          </div>
          <button className="reply-bar-cancel" onClick={onCancelReply} aria-label="Cancel reply">
            ✕
          </button>
        </div>
      )}

      {fileError && <div className="composer-file-error">{fileError}</div>}

      <form onSubmit={handleSubmit} className="composer">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFilePick}
          style={{ display: 'none' }}
          accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain"
        />
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="Attach file"
          title="Attach an image or file"
        >
          {uploading ? '…' : '📎'}
        </button>
        <input
          type="text"
          placeholder="Message..."
          value={text}
          onChange={handleChange}
          className="composer-input"
          maxLength={MAX_MESSAGE_LENGTH}
        />
        <button type="submit" className="send-btn" disabled={text.trim().length === 0} aria-label="Send message">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
            <path d="M4 12L20 4L13 20L11 13L4 12Z" fill="currentColor" />
          </svg>
        </button>
      </form>
    </div>
  );
}

export default MessageInput;
