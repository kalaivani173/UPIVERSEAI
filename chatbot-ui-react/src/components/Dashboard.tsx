import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import MainContent from './MainContent';
import { AppState } from '../App';

interface DashboardProps {
  appState: AppState;
  currentTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  updateAppState: (updates: Partial<AppState>) => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  appState,
  currentTab,
  onTabChange,
  onLogout,
  updateAppState
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [backendStatus, setBackendStatus] = useState('Checking...');

  // Check backend health
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch('http://localhost:8000/docs', {
          signal: AbortSignal.timeout(2500)
        });
        if (response.ok) {
          setBackendStatus('Online');
        } else {
          setBackendStatus('Offline');
        }
      } catch (error) {
        setBackendStatus('Offline');
      }
    };

    checkBackend();
    const interval = setInterval(checkBackend, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <div className="screen" id="appScreen">
      <Sidebar
        appState={appState}
        currentTab={currentTab}
        onTabChange={onTabChange}
        onLogout={onLogout}
        collapsed={sidebarCollapsed}
        onToggle={toggleSidebar}
        backendStatus={backendStatus}
      />
      <MainContent
        appState={appState}
        currentTab={currentTab}
        updateAppState={updateAppState}
      />
    </div>
  );
};

export default Dashboard;