import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';

const QUICK_EMOJIS = ['👍', '❤️', '🚀', '😂', '🎉', '🔥'];

export const MessageBubble = ({ message, onEdit, onDelete }) => {
  const { user } = useAuth();
  const { toggleReaction } = useChat();
  const isMine = Boolean(user?.id) && String(message.senderId) === String(user.id);
  const isDeleted = message.isDeleted;
  const [showMenu, setShowMenu] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const actionsRef = useRef(null);

  // Close the picker/menu only when the user clicks outside this message's actions.
  // A full-screen overlay was intercepting clicks immediately after opening the picker.
  useEffect(() => {
    if (!showReactionPicker && !showMenu) return undefined;

    const handlePointerDown = (event) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target)) {
        setShowReactionPicker(false);
        setShowMenu(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [showReactionPicker, showMenu]);

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Group reactions: { emoji -> { count, users, iMine } }
  const groupedReactions = React.useMemo(() => {
    if (!message.reactions || message.reactions.length === 0) return [];
    const map = new Map();
    for (const r of message.reactions) {
      if (!map.has(r.emoji)) {
        map.set(r.emoji, { emoji: r.emoji, count: 0, users: [], iMine: false });
      }
      const entry = map.get(r.emoji);
      entry.count++;
      entry.users.push(r.username || r.userId);
      if (r.userId === user?.id) entry.iMine = true;
    }
    return Array.from(map.values());
  }, [message.reactions, user?.id]);

  const handleReaction = async (emoji) => {
    if (isReacting || isDeleted) return;
    setIsReacting(true);
    setShowReactionPicker(false);
    setShowMenu(false);
    try {
      await toggleReaction(message.id, emoji);
    } catch (err) {
      console.error('Reaction failed:', err);
    } finally {
      setIsReacting(false);
    }
  };

  const copyCodeToClipboard = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const readByOthers = isMine && message.readBy && message.readBy.length > 0;

  const closeAll = () => {
    setShowMenu(false);
    setShowReactionPicker(false);
  };

  // Simple, clean code-block formatter
  const renderContent = (text) => {
    if (isDeleted) {
      return <em>This message was deleted</em>;
    }
    if (!text) return null;

    if (text.includes('```')) {
      const parts = text.split(/(```[\s\S]*?```)/g);
      return parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const rawCode = part.slice(3, -3).trim();
          return (
            <div key={index} className="code-snippet-box">
              <div className="code-snippet-header">
                <span className="code-snippet-tag">Code Snippet</span>
                <button
                  type="button"
                  className="code-copy-btn"
                  onClick={() => copyCodeToClipboard(rawCode)}
                >
                  {copiedCode ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <pre className="code-snippet-content"><code>{rawCode}</code></pre>
            </div>
          );
        }
        return <span key={index}>{part}</span>;
      });
    }

    return text;
  };

  return (
    <div
      className={`message-row ${isMine ? 'mine' : 'theirs'} ${isDeleted ? 'deleted' : ''} ${showReactionPicker || showMenu ? 'popover-open' : ''}`}
    >
      {!isMine && (
        <img
          src={message.sender?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${message.sender?.fullName || 'User'}`}
          alt={message.sender?.fullName || 'User'}
          className="message-avatar"
        />
      )}

      <div className="message-content-wrapper">
        {!isMine && (
          <span className="message-sender-name">
            {message.sender?.fullName || message.sender?.username || 'User'}
          </span>
        )}

        {/* Action buttons sit beside the bubble */}
        <div ref={actionsRef} className={`bubble-and-actions ${isMine ? 'mine' : 'theirs'} ${showReactionPicker || showMenu ? 'popover-open' : ''}`}>

          {/* Left-side actions (for "mine" messages) */}
          {isMine && !isDeleted && (
            <div className="message-side-actions left">
              {/* Emoji reaction button */}
              <div className="reaction-btn-wrap">
                <button
                  type="button"
                  className="side-action-btn"
                  onClick={() => { setShowReactionPicker(!showReactionPicker); setShowMenu(false); }}
                  title="Add reaction"
                >
                  <span className="side-action-emoji">😊</span>
                </button>
                {showReactionPicker && (
                  <div className="emoji-picker-popover picker-left">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="emoji-option"
                        onClick={() => handleReaction(emoji)}
                        disabled={isReacting}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Edit/Delete menu */}
              <div className="reaction-btn-wrap">
                <button
                  type="button"
                  className="side-action-btn"
                  onClick={() => { setShowMenu(!showMenu); setShowReactionPicker(false); }}
                  title="Message options"
                >
                  <span className="side-action-dots">⋮</span>
                </button>
                {showMenu && (
                  <div className="message-context-menu menu-left">
                    <button
                      type="button"
                      className="menu-item"
                      onClick={() => { closeAll(); onEdit(message); }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="menu-item delete"
                      onClick={() => { closeAll(); onDelete(message); }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* The actual bubble */}
          <div className="message-bubble-body">
            <div className="message-text">
              {renderContent(message.text)}
            </div>
            {!isDeleted && message.attachments?.length > 0 && (
              <div className="message-attachments">
                {message.attachments.map((file) => {
                  const fileUrl = `${import.meta.env.VITE_API_URL || ''}${file.url}`;
                  return file.kind === 'image' ? (
                    <a className="attachment-image-link" href={fileUrl} target="_blank" rel="noreferrer" key={file.filename}>
                      <img className="attachment-image" src={fileUrl} alt={file.originalName} loading="lazy" />
                    </a>
                  ) : (
                    <a className="attachment-file" href={fileUrl} target="_blank" rel="noreferrer" download={file.originalName} key={file.filename}>
                      <span className="attachment-file-icon">{file.kind === 'pdf' ? 'PDF' : 'FILE'}</span>
                      <span><strong>{file.originalName}</strong><small>{(file.size / 1024).toFixed(0)} KB · Download</small></span>
                    </a>
                  );
                })}
              </div>
            )}
            <div className="message-meta">
              {message.isEdited && !isDeleted && <span className="edited-tag">(edited)</span>}
              <span className="message-timestamp">{formatTime(message.createdAt)}</span>
              {isMine && !isDeleted && (
                <span className={`read-tick ${readByOthers ? 'read' : 'sent'}`} title={readByOthers ? 'Read' : 'Sent'}>
                  {readByOthers ? '✓✓' : '✓'}
                </span>
              )}
            </div>
          </div>

          {/* Right-side reaction button (for "theirs" messages) */}
          {!isMine && !isDeleted && (
            <div className="message-side-actions right">
              <div className="reaction-btn-wrap">
                <button
                  type="button"
                  className="side-action-btn"
                  onClick={() => { setShowReactionPicker(!showReactionPicker); }}
                  title="Add reaction"
                >
                  <span className="side-action-emoji">😊</span>
                </button>
                {showReactionPicker && (
                  <div className="emoji-picker-popover picker-right">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="emoji-option"
                        onClick={() => handleReaction(emoji)}
                        disabled={isReacting}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Reaction chips below the bubble */}
        {groupedReactions.length > 0 && (
          <div className="reaction-chips">
            {groupedReactions.map(({ emoji, count, users, iMine: myReaction }) => (
              <button
                key={emoji}
                type="button"
                className={`reaction-chip ${myReaction ? 'my-reaction' : ''}`}
                onClick={() => handleReaction(emoji)}
                disabled={isReacting || isDeleted}
                title={users.join(', ')}
              >
                <span className="reaction-emoji">{emoji}</span>
                <span className="reaction-count">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default MessageBubble;
