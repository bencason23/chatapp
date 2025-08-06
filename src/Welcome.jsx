import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './welcome.css';
import logo from '../Public/logo.png'; // Adjust path as needed

const Welcome = () => {
  const [progress, setProgress] = useState(0);
  const navigate = useNavigate();

  // Progress updater
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 1;
      });
    }, 30);

    return () => clearInterval(interval);
  }, []);

  // ✅ Navigate after progress reaches 100
  useEffect(() => {
    if (progress === 100) {
      navigate('/Login');
    }
  }, [progress, navigate]);

  return (
    <div className="landing-container">
      <img src={logo} alt="Logo" className="logo" />
      <h1 className="welcome-text">Welcome to Unify</h1>
      <div className="loading-bar">
        <div className="loading-progress" style={{ width: `${progress}%` }}></div>
      </div>
    </div>
  );
};

export default Welcome;

