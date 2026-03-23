import React from 'react';
import { AppState } from '../App';

interface SidebarProps {
  appState: AppState;
  currentTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  collapsed: boolean;
  onToggle: () => void;
  backendStatus: string;
}

const Sidebar: React.FC<SidebarProps> = ({
  appState,
  currentTab,
  onTabChange,
  onLogout,
  collapsed,
  onToggle,
  backendStatus
}) => {
  const navItems = [
    {
      id: 'fb',
      label: 'Feature Builder',
      icon: '⚡',
      badge: 'NEW',
      badgeColor: 'var(--teal)',
      special: true
    },
    {
      id: 'pkg',
      label: 'Product Assistant',
      icon: '📄',
      default: true
    },
    {
      id: 'ai',
      label: 'Developer Assistant',
      icon: '💬',
      badge: 'LIVE'
    },
    {
      id: 'cr',
      label: 'Change Management',
      icon: '📋'
    },
    {
      id: 'partners',
      label: 'Partners',
      icon: '🤝'
    }
  ];

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sb-top">
        <div className="brand">
          <div className="b-icon">⚡</div>
          <div>
            <div className="b-name">ChangeIQ</div>
            <div className="b-sub">NPCI · UPI</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          <div
            className="theme-toggle"
            onClick={() => {/* TODO: implement theme toggle */}}
            id="themeToggleBtn"
            title="Toggle light/dark theme"
          >
            🌙
          </div>
          <div
            className="sb-toggle"
            onClick={onToggle}
            title="Collapse sidebar"
          >
            &#9776;
          </div>
        </div>
      </div>

      <div className="div"></div>
      <div className="nl">Menu</div>

      {navItems.map(item => (
        <div
          key={item.id}
          className={`ni ${currentTab === item.id ? 'active' : ''} ${item.special ? '' : ''}`}
          data-tip={item.label}
          onClick={() => onTabChange(item.id)}
          style={item.special ? {
            background: 'linear-gradient(135deg,rgba(45,212,191,.12),rgba(8,145,178,.08))',
            border: '1px solid rgba(45,212,191,.2)',
            color: 'var(--teal)'
          } : {}}
        >
          <span>{item.icon}</span>
          <span className="ni-label">{item.label}</span>
          {item.badge && (
            <span
              className="nbadge"
              style={{ backgroundColor: item.badgeColor || 'var(--teal)' }}
            >
              {item.badge}
            </span>
          )}
        </div>
      ))}

      <div className="div"></div>

      <div className="sp">
        <div className="dot g"></div>
        Backend API
        <span
          style={{
            marginLeft: 'auto',
            color: backendStatus === 'Online' ? 'var(--green)' : 'var(--red)',
            fontWeight: 600
          }}
        >
          {backendStatus}
        </span>
      </div>

      <div className="sp">
        <div className="dot g" style={{ animationDelay: '.5s' }}></div>
        AI Agent
        <span style={{ marginLeft: 'auto', color: 'var(--green)', fontWeight: 600 }}>
          Ready
        </span>
      </div>

      <div className="sp">
        <div className="dot y"></div>
        OpenAI
        <span style={{ marginLeft: 'auto', color: 'var(--gold)', fontWeight: 600 }}>
          Standby
        </span>
      </div>

      <div className="u-card">
        <div className="u-av">{appState.abbr}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="u-name">{appState.username || 'User'}</div>
          <div className="u-role">Product Manager</div>
        </div>
        <div className="lout" onClick={onLogout} title="Logout">
          ✕
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;