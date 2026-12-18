import { useChat } from '../contexts/ChatContext';
import { IconPlus, IconTrash, IconMessage, IconClose } from './Icons';

interface ChatSidebarProps {
  open: boolean;
  onClose: () => void;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(ts).toLocaleDateString('en-LK', { month: 'short', day: 'numeric' });
}

export function ChatSidebar({ open, onClose }: ChatSidebarProps) {
  const { sessions, activeSessionId, newChat, switchSession, deleteSession } = useChat();

  const visible = sessions
    .filter((s) => s.messages.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onClose} />}
      <aside className={`chat-sidebar ${open ? 'open' : ''}`} aria-label="Chat history" hidden={!open}>
        <div className="sidebar-header">
          <span className="sidebar-title">Your chats</span>
          <button className="sidebar-close-btn" onClick={onClose} aria-label="Close sidebar">
            <IconClose size={16} />
          </button>
        </div>

        <button
          className="sidebar-new-btn"
          onClick={() => { newChat(); onClose(); }}
        >
          <IconPlus size={16} /> New chat
        </button>

        <div className="sidebar-list">
          {visible.length === 0 ? (
            <div className="sidebar-empty">No conversations yet. Start chatting with Kapri!</div>
          ) : (
            visible.map((s) => (
              <div
                key={s.id}
                className={`sidebar-item ${s.id === activeSessionId ? 'active' : ''}`}
                onClick={() => { switchSession(s.id); onClose(); }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') { switchSession(s.id); onClose(); } }}
              >
                <span className="sidebar-item-icon"><IconMessage size={15} /></span>
                <div className="sidebar-item-body">
                  <span className="sidebar-item-title">{s.title}</span>
                  <span className="sidebar-item-time">{relativeTime(s.updatedAt)}</span>
                </div>
                <button
                  className="sidebar-item-del"
                  onClick={(e) => { e.stopPropagation(); deleteSession(s.id); }}
                  aria-label="Delete chat"
                  title="Delete chat"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
