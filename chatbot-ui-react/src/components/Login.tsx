import React, { useState, useEffect } from 'react';

interface LoginProps {
  onLogin: (username: string) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = () => {
    if (!username.trim() || !password.trim()) {
      setError('Please enter username and password.');
      return;
    }

    // Simple login validation - in real app, this would call an API
    if (username && password) {
      onLogin(username);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleLogin();
    }
  };

  useEffect(() => {
    const handleGlobalKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleLogin();
      }
    };

    document.addEventListener('keydown', handleGlobalKeyPress);
    return () => document.removeEventListener('keydown', handleGlobalKeyPress);
  }, [username, password]);

  return (
    <div className="screen" id="loginScreen">
      <div className="ll">
        <div className="grid-bg"></div>
        <div className="ll-brand">
          <div className="ll-icon">⚡</div>
          <div>
            <div className="ll-name">ChangeIQ</div>
            <div className="ll-sub">NPCI · UPI Platform</div>
          </div>
        </div>
        <div className="ll-hero">
          <h1>AI-Powered <span>UPI Change</span><br />Management</h1>
          <p>Automate API spec changes, generate real Java patches, and deploy directly into your javacoderepo.</p>
        </div>
        <div className="ll-feats">
          <div className="ll-feat">
            <div className="fi">🧠</div>
            GPT-4 powered XSD & spec generation
          </div>
          <div className="ll-feat">
            <div className="fi">☕</div>
            Real Java DTO patches written to javacoderepo
          </div>
          <div className="ll-feat">
            <div className="fi">🔏</div>
            Cryptographically signed manifests
          </div>
          <div className="ll-feat">
            <div className="fi">🚀</div>
            Git commit after deploy
          </div>
        </div>
      </div>
      <div className="lr">
        <div className="lbox">
          <h2>Welcome back</h2>
          <p>Sign in to start managing UPI API changes</p>
          <div className="lf">
            <label>Username</label>
            <input
              type="text"
              id="lu"
              placeholder="Enter username"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyPress={handleKeyPress}
            />
          </div>
          <div className="lf">
            <label>Password</label>
            <input
              type="password"
              id="lp"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyPress={handleKeyPress}
            />
          </div>
          <div className="lerr" id="lerr" style={{ display: error ? 'block' : 'none' }}>
            {error}
          </div>
          <button className="lbtn" onClick={handleLogin}>
            Sign In →
          </button>
          <div className="lfooter">NPCI Internal Portal · v2.4.1</div>
        </div>
      </div>
    </div>
  );
};

export default Login;