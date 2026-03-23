import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import './App.css';

export interface AppState {
  username: string;
  abbr: string;
  crId: string;
  description: string;
  productDetails: string;
  changeType: string;
  apiName: string;
  fileRaw: File | null;
  fileName: string;
  xsdContent: string;
  tags: string[];
  selectedTag: string;
  step: number;
  generatedPatch: any;
}

const initialState: AppState = {
  username: '',
  abbr: '',
  crId: '',
  description: '',
  productDetails: '',
  changeType: '',
  apiName: '',
  fileRaw: null,
  fileName: '',
  xsdContent: '',
  tags: [],
  selectedTag: '',
  step: 1,
  generatedPatch: null
};

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [appState, setAppState] = useState<AppState>(initialState);
  const [currentTab, setCurrentTab] = useState('pkg');

  const handleLogin = (username: string) => {
    setAppState(prev => ({ ...prev, username, abbr: username.slice(0, 2).toUpperCase() }));
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setAppState(initialState);
    setCurrentTab('pkg');
  };

  const updateAppState = (updates: Partial<AppState>) => {
    setAppState(prev => ({ ...prev, ...updates }));
  };

  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Dashboard
      appState={appState}
      currentTab={currentTab}
      onTabChange={setCurrentTab}
      onLogout={handleLogout}
      updateAppState={updateAppState}
    />
  );
}

export default App;
