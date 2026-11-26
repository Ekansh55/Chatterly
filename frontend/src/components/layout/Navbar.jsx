import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { ProfileModal } from '../modals/ProfileModal';

export const Navbar = ({ onOpenNewChat, onOpenNewGroup, onOpenTasks, soundEnabled, onToggleSound }) => {
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();
  const [showProfile, setShowProfile] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="app-navbar">
      <div className="navbar-left">
        <div className="navbar-brand">
          <div className="brand-icon">⚡</div>
          <div className="brand-text">
            <span className="brand-title">Chatterly</span>
            <span className="brand-subtitle">Team Collaboration</span>
          </div>
        </div>

        {/* Real-time Socket Connection Status Pill */}
        <div className={`status-pill ${isConnected ? 'online' : 'offline'}`} title={isConnected ? 'Connected to Socket.IO server' : 'Disconnected'}>
          <span className="status-dot"></span>
          <span className="status-label">{isConnected ? 'Live WebSocket' : 'Connecting...'}</span>
        </div>
      </div>

      <div className="navbar-right">
        {/* Quick Actions */}
        <button
          type="button"
          className="btn-nav-action"
          onClick={onOpenNewChat}
          title="Start 1-on-1 direct conversation"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="8.5" cy="7" r="4"></circle>
            <line x1="20" y1="8" x2="20" y2="14"></line>
            <line x1="23" y1="11" x2="17" y2="11"></line>
          </svg>
          <span>New Chat</span>
        </button>

        <button
          type="button"
          className="btn-nav-action primary"
          onClick={onOpenNewGroup}
          title="Create a team channel"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          <span>New Channel</span>
        </button>

        <button type="button" className="btn-nav-action" onClick={onOpenTasks} title="Open team task board">✓ <span>Tasks</span></button>

        {/* Audio notification chime toggle */}
        <button
          type="button"
          className={`btn-icon-toggle ${soundEnabled ? 'active' : ''}`}
          onClick={onToggleSound}
          title={soundEnabled ? 'Mute notification sounds' : 'Enable notification sounds'}
        >
          {soundEnabled ? '🔔' : '🔕'}
        </button>

        {/* User Profile Menu */}
        <div className="user-profile-menu">
          <button
            type="button"
            className="user-profile-btn"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <img
              src={user?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.fullName || 'User'}`}
              alt={user?.fullName}
              className="user-avatar-sm"
            />
            <span className="user-name-text">{user?.fullName || user?.username}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M6 9l6 6 6-6"></path>
            </svg>
          </button>

          {dropdownOpen && (
            <div className="profile-dropdown-menu" onMouseLeave={() => setDropdownOpen(false)}>
              <div className="profile-dropdown-header">
                <strong>{user?.fullName}</strong>
                <small>@{user?.username}</small>
              </div>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setShowProfile(true);
                  setDropdownOpen(false);
                }}
              >
                Profile Settings
              </button>
              <button
                type="button"
                className="dropdown-item danger"
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </header>
  );
};
