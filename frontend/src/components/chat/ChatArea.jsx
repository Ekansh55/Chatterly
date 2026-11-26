import React, { useState, useEffect, useRef } from 'react';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import { MessageBubble } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';
import { EditMessageModal } from '../modals/EditMessageModal';

export const ChatArea = ({ onOpenGroupDetails, onBackToSidebar, isGroupDetailsOpen }) => {
  const {
    activeConversation,
    activeConversationId,
    activeMessages,
    currentTypingUsers,
    isLoadingMessages,
    sendMessage,
    sendAttachments,
    searchMessages,
    editMessage,
    deleteMessage,
    startTyping,
    stopTyping
  } = useChat();

  const { isUserOnline } = useSocket();
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [editingMessage, setEditingMessage] = useState(null);

  // New Features: In-chat search, Pinned banner
  const [searchQuery, setSearchQuery] = useState('');
  const [serverSearchResults, setServerSearchResults] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [pinnedNotice, setPinnedNotice] = useState('📌 Sprint Milestone: Viva evaluation demo ready. Real-time Socket.IO events synchronized.');

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const isDirect = activeConversation?.type === 'direct';
  const otherUser = activeConversation?.otherUser;
  const isRecipientOnline = isDirect && otherUser ? isUserOnline(otherUser.id) : false;

  // Auto-scroll to bottom on messages change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeMessages, currentTypingUsers]);

  // Focus input when conversation changes
  useEffect(() => {
    if (activeConversationId) {
      inputRef.current?.focus();
      setSearchQuery('');
      setShowSearch(false);
    }
  }, [activeConversationId]);

  useEffect(() => {
    let cancelled = false;
    if (!searchQuery.trim() || searchQuery.trim().length < 2 || !activeConversationId) {
      setServerSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await searchMessages(activeConversationId, searchQuery.trim());
        if (!cancelled) setServerSearchResults(data.messages || []);
      } catch (error) {
        if (!cancelled) setServerSearchResults(null);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery, activeConversationId, searchMessages]);

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);
    const valid = files.filter((file) => file.size <= 10 * 1024 * 1024);
    if (valid.length !== files.length) window.alert('Each file must be 10 MB or smaller.');
    setSelectedFiles((prev) => [...prev, ...valid].slice(0, 5));
    event.target.value = '';
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);

    if (val.trim()) {
      startTyping(activeConversationId);
    } else {
      stopTyping(activeConversationId);
    }
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && selectedFiles.length === 0) || isSending) return;

    const textToSend = inputText.trim();
    const filesToSend = selectedFiles;
    setInputText('');
    stopTyping(activeConversationId);

    try {
      setIsSending(true);
      if (filesToSend.length) await sendAttachments(filesToSend, textToSend);
      else await sendMessage(textToSend);
      setSelectedFiles([]);
    } catch (err) {
      console.error('Failed to send message:', err);
      setInputText(textToSend);
      setSelectedFiles(filesToSend);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleDeleteConfirm = async (msg) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      try {
        await deleteMessage(msg.id);
      } catch (err) {
        alert(err.message || 'Failed to delete message');
      }
    }
  };

  // Export conversation transcript
  const handleExportChat = () => {
    if (!activeMessages || activeMessages.length === 0) {
      alert('No messages to export.');
      return;
    }
    const lines = [
      `Chatterly Conversation Export: ${activeConversation.displayName}`,
      `Exported on: ${new Date().toLocaleString()}`,
      '-------------------------------------------------------',
      ''
    ];
    activeMessages.forEach((m) => {
      const time = new Date(m.createdAt).toLocaleTimeString();
      const sender = m.sender?.fullName || m.sender?.username || 'User';
      lines.push(`[${time}] ${sender}: ${m.text}`);
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeConversation.displayName.replace(/\s+/g, '_')}_transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Quick insert code snippet block
  const handleInsertCodeSnippet = () => {
    setInputText((prev) => {
      const prefix = prev ? prev + '\n' : '';
      return `${prefix}\`\`\`js\n// Write code snippet here\n\`\`\`\n`;
    });
    inputRef.current?.focus();
  };

  // Filter messages by in-chat search query
  const displayedMessages = searchQuery.trim()
    ? (serverSearchResults || activeMessages.filter((m) => m.text?.toLowerCase().includes(searchQuery.toLowerCase())))
    : activeMessages;

  // 1. Tasteful Empty State when NO conversation is selected
  if (!activeConversationId || !activeConversation) {
    return (
      <main className="chat-area empty-chat-state">
        <div className="empty-chat-card">
          <div className="empty-chat-icon">⚡</div>
          <h3 className="empty-chat-title">Welcome to Chatterly</h3>
          <p className="empty-chat-desc">
            Select a direct message or team channel from the sidebar to start collaborating in real-time.
          </p>
          <div className="empty-quick-hint">
            <span>Powered by <strong>Express + Socket.IO</strong> with authenticated rooms and active presence tracking.</span>
          </div>
        </div>
      </main>
    );
  }

  // 2. Active Conversation View
  return (
    <main className="chat-area">
      {/* Conversation Header */}
      <header className="chat-header">
        <div className="chat-header-info">
          {onBackToSidebar && (
            <button
              type="button"
              className="btn-icon mobile-back-btn"
              onClick={onBackToSidebar}
              title="Back to conversation list"
            >
              ←
            </button>
          )}

          <div className="chat-header-avatar-wrap">
            {isDirect ? (
              <>
                <img
                  src={otherUser?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${activeConversation.displayName}`}
                  alt={activeConversation.displayName}
                  className="chat-header-avatar"
                />
                <span
                  className={`presence-dot ${isRecipientOnline ? 'online' : 'offline'}`}
                  title={isRecipientOnline ? 'Online' : 'Offline'}
                ></span>
              </>
            ) : (
              <div className="group-avatar-stack">
                {activeConversation.participants?.slice(0, 3).map((p, idx) => (
                  <img
                    key={p.id}
                    src={p.avatarUrl}
                    alt={p.fullName || p.username}
                    className="stack-avatar"
                    style={{ zIndex: 3 - idx }}
                    title={`${p.fullName || p.username} (${p.role})`}
                  />
                ))}
                {activeConversation.participants?.length > 3 && (
                  <span className="stack-more">+{activeConversation.participants.length - 3}</span>
                )}
              </div>
            )}
          </div>

          <div className="chat-header-text">
            <div className="header-title-row">
              <h2 className="chat-header-title">{activeConversation.displayName}</h2>
              <span className={isDirect ? 'header-pill-direct' : 'header-pill-group'}>
                {isDirect ? 'Direct' : 'Group'}
              </span>
            </div>
            <div className="chat-header-subtitle">
              {isDirect ? (
                isRecipientOnline ? (
                  <span className="text-online">● Online via Socket.IO</span>
                ) : (
                  <span className="text-offline">○ Offline (Messages queued)</span>
                )
              ) : (
                <span>
                  {activeConversation.participants?.length || 0} members
                  {activeConversation.description ? ` • ${activeConversation.description}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Header Action Tools */}
        <div className="chat-header-actions">
          {/* Toggle in-chat message search */}
          <button
            type="button"
            className={`btn-header-tool ${showSearch ? 'active' : ''}`}
            onClick={() => {
              setShowSearch(!showSearch);
              if (showSearch) setSearchQuery('');
            }}
            title="Search messages in this conversation"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </button>

          {/* Export conversation transcript */}
          <button
            type="button"
            className="btn-header-tool"
            onClick={handleExportChat}
            title="Export conversation history"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>

          {!isDirect && (
            <button
              type="button"
              className={`btn-group-info ${isGroupDetailsOpen ? 'active' : ''}`}
              onClick={onOpenGroupDetails}
              title="View channel members and settings"
            >
              <span>Members ({activeConversation.participants?.length || 0})</span>
            </button>
          )}
        </div>
      </header>

      {/* In-Chat Search Bar Drawer */}
      {showSearch && (
        <div className="inchat-search-bar">
          <input
            type="text"
            placeholder="Search keywords in this chat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <span className="search-match-count">
              {displayedMessages.length} match{displayedMessages.length === 1 ? '' : 'es'}
            </span>
          )}
          <button
            type="button"
            className="btn-close-search"
            onClick={() => {
              setShowSearch(false);
              setSearchQuery('');
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Pinned Announcement Banner */}
      {pinnedNotice && (
        <div className="pinned-notice-bar">
          <div className="pinned-notice-content">
            <span className="pinned-icon">📌</span>
            <span className="pinned-text">{pinnedNotice}</span>
          </div>
          <button
            type="button"
            className="pinned-dismiss-btn"
            onClick={() => setPinnedNotice(null)}
            title="Dismiss announcement"
          >
            ✕
          </button>
        </div>
      )}

      {/* Message Feed Container */}
      <div className="messages-feed">
        <div className="messages-stream-container">
          {/* Conversation Intro */}
          <div className="conversation-intro-banner">
            <div className="intro-avatar-wrap">
              {isDirect ? (
                <img
                  src={otherUser?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${activeConversation.displayName}`}
                  alt={activeConversation.displayName}
                  className="intro-avatar"
                />
              ) : (
                <div className="intro-group-avatar">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                  </svg>
                </div>
              )}
            </div>
            <h3 className="intro-name">{activeConversation.displayName}</h3>
            <p className="intro-description">
              {isDirect
                ? `Direct communication with ${activeConversation.displayName}. Messages are delivered in real-time.`
                : activeConversation.description || `Welcome to ${activeConversation.displayName}.`}
            </p>
            <div className="conversation-date-divider">
              <span className="divider-label">Messages</span>
            </div>
          </div>

          {/* Messages list */}
          {isLoadingMessages && activeMessages.length === 0 ? (
            <div className="messages-loading">
              <span className="spinner-sm"></span>
              <span>Loading messages...</span>
            </div>
          ) : displayedMessages.length === 0 ? (
            <div className="messages-empty-notice">
              {searchQuery ? (
                <p>No messages match your search "{searchQuery}"</p>
              ) : (
                <>
                  <p>No messages in this chat yet.</p>
                  <span>Say hello to start the conversation! 👋</span>
                </>
              )}
            </div>
          ) : (
            displayedMessages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onEdit={(m) => setEditingMessage(m)}
                onDelete={handleDeleteConfirm}
              />
            ))
          )}

          {/* Typing Indicator */}
          <TypingIndicator typingUsers={currentTypingUsers} />

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Message Composer */}
      <div className="composer-wrapper">
        <form onSubmit={handleSendMessage} className="message-composer">
          {/* Quick Toolbar */}
          <div className="composer-toolbar">
            <button type="button" className="toolbar-btn" onClick={() => fileInputRef.current?.click()} title="Attach images, PDFs or documents">＋ Attach files</button>
            <input ref={fileInputRef} type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain,.doc,.docx" hidden onChange={handleFileSelection} />
            <button
              type="button"
              className="toolbar-btn"
              onClick={handleInsertCodeSnippet}
              title="Insert formatted code snippet"
            >
              <span>&lt;/&gt; Code</span>
            </button>
          </div>

          {selectedFiles.length > 0 && <div className="selected-attachments">{selectedFiles.map((file, index) => <span className="selected-attachment" key={`${file.name}-${index}`}>{file.name}<button type="button" onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== index))}>×</button></span>)}</div>}
          <div className="composer-input-row">
            <textarea
              ref={inputRef}
              rows={2}
              placeholder={`Message ${activeConversation.displayName}... (Enter to send, Shift+Enter for new line)`}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
            />
            <button
              type="submit"
              className="composer-send-btn"
              disabled={(!inputText.trim() && selectedFiles.length === 0) || isSending}
              title="Send message"
            >
              {isSending ? (
                <span className="spinner-sm"></span>
              ) : (
                <>
                  <span>Send</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="22" y1="2" x2="11" y2="13"></line>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                  </svg>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Edit Message Modal */}
      {editingMessage && (
        <EditMessageModal
          message={editingMessage}
          onClose={() => setEditingMessage(null)}
          onSave={editMessage}
        />
      )}
    </main>
  );
};

export default ChatArea;
