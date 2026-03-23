import React from 'react';
import { AppState } from '../App';
import FeatureBuilder from '../feature-builder/App';

interface MainContentProps {
  appState: AppState;
  currentTab: string;
  updateAppState: (updates: Partial<AppState>) => void;
}

const MainContent: React.FC<MainContentProps> = ({
  appState,
  currentTab,
  updateAppState
}) => {
  const renderTabContent = () => {
    switch (currentTab) {
      case 'fb':
        return <FeatureBuilder />;
      case 'pkg':
        return (
          <div style={{ padding: '20px' }}>
            <h2>Product Assistant</h2>
            <p>Product management tools will be implemented here.</p>
          </div>
        );
      case 'ai':
        return (
          <div style={{ padding: '20px' }}>
            <h2>Developer Assistant</h2>
            <p>AI-powered development tools will be implemented here.</p>
          </div>
        );
      case 'cr':
        return (
          <div style={{ padding: '20px' }}>
            <h2>Change Management</h2>
            <p>Change request management tools will be implemented here.</p>
          </div>
        );
      case 'partners':
        return (
          <div style={{ padding: '20px' }}>
            <h2>Partners</h2>
            <p>Partner management tools will be implemented here.</p>
          </div>
        );
      default:
        return (
          <div style={{ padding: '20px' }}>
            <h2>Welcome to ChangeIQ</h2>
            <p>Select a tab from the sidebar to get started.</p>
          </div>
        );
    }
  };

  return (
    <main className="main">
      <div className="topbar">
        <div className="topbar-t">
          {currentTab === 'fb' && 'Feature Builder'}
          {currentTab === 'pkg' && 'Product Assistant'}
          {currentTab === 'ai' && 'Developer Assistant'}
          {currentTab === 'cr' && 'Change Management'}
          {currentTab === 'partners' && 'Partners'}
        </div>
        <div className="chip teal" id="backendChip">
          🟢 Backend :8000
        </div>
      </div>

      <div className="chat-wrap">
        <div className="chat-body">
          {renderTabContent()}
        </div>
      </div>
    </main>
  );
};

export default MainContent;