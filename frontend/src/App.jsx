import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useChat } from './context/ChatContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/sidebar/Sidebar';
import { ChatArea } from './components/chat/ChatArea';
import { NewChatModal } from './components/modals/NewChatModal';
import { NewGroupModal } from './components/modals/NewGroupModal';
import { GroupDetailsModal } from './components/modals/GroupDetailsModal';
import { TaskManagerModal } from './components/modals/TaskManagerModal';

export const App = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { activeConversation, activeConversationId, selectConversation } = useChat();

  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showGroupDetails, setShowGroupDetails] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Close group details if switched to a direct conversation
  const isGroupActive = activeConversation?.type === 'group';

  if (isLoading) {
    return (
      <div className="app-loading-screen">
        <div className="loading-card">
          <div className="brand-logo-icon pulse">⚡</div>
          <h3>Connecting to Chatterly...</h3>
          <p className="loading-sub">Initializing real-time workspace</p>
          <span className="spinner-sm"></span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return (
    <div className="app-layout">
      {/* Top Navigation Bar */}
      <Navbar
        onOpenNewChat={() => setShowNewChat(true)}
        onOpenNewGroup={() => setShowNewGroup(true)}
        onOpenTasks={() => setShowTasks(true)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
      />

      {/* Main Workspace (Left: Sidebar, Right: Chat Area & optional Group Details) */}
      <div
        className={`chat-workspace ${activeConversationId ? 'chat-open' : 'sidebar-open'} ${
          showGroupDetails && isGroupActive ? 'details-open' : ''
        }`}
      >
        <Sidebar
          onOpenNewChat={() => setShowNewChat(true)}
          onOpenNewGroup={() => setShowNewGroup(true)}
        />

        <ChatArea
          isGroupDetailsOpen={showGroupDetails && isGroupActive}
          onOpenGroupDetails={() => setShowGroupDetails(!showGroupDetails)}
          onBackToSidebar={() => {
            selectConversation(null);
            setShowGroupDetails(false);
          }}
          soundEnabled={soundEnabled}
        />

        {showGroupDetails && isGroupActive && (
          <GroupDetailsModal onClose={() => setShowGroupDetails(false)} />
        )}
      </div>

      {showNewChat && <NewChatModal onClose={() => setShowNewChat(false)} />}
      {showNewGroup && <NewGroupModal onClose={() => setShowNewGroup(false)} />}
      {showTasks && <TaskManagerModal onClose={() => setShowTasks(false)} />}
    </div>
  );
};

export default App;
