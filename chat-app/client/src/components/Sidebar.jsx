import { getAvatarColor, getInitials } from '../utils/avatar';
import { scopesEqual } from '../utils/scope';

function Sidebar({ rooms, onlineUsers, currentUser, activeScope, onSelectRoom, onSelectDM }) {
  const otherUsers = onlineUsers.filter((u) => u !== currentUser);

  return (
    <aside className="sidebar">
      <div className="sidebar-section">
        <div className="sidebar-heading">Channels</div>
        {rooms.map((room) => {
          const active = scopesEqual(activeScope, { type: 'room', roomId: room.id });
          return (
            <button
              key={room.id}
              className={`sidebar-item ${active ? 'active' : ''}`}
              onClick={() => onSelectRoom(room.id)}
            >
              <span className="sidebar-hash">#</span>
              {room.name}
            </button>
          );
        })}
      </div>

      <div className="sidebar-section">
        <div className="sidebar-heading">Direct messages · {otherUsers.length} online</div>
        {otherUsers.length === 0 && <div className="sidebar-empty">No one else online</div>}
        {otherUsers.map((user) => {
          const active = scopesEqual(activeScope, { type: 'dm', withUser: user });
          return (
            <button
              key={user}
              className={`sidebar-item ${active ? 'active' : ''}`}
              onClick={() => onSelectDM(user)}
            >
              <span className="avatar sm" style={{ background: getAvatarColor(user) }}>
                {getInitials(user)}
              </span>
              {user}
              <span className="sidebar-online-dot" />
            </button>
          );
        })}
      </div>
    </aside>
  );
}

export default Sidebar;
