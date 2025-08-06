import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';

import Chat from './Chat';
import Register from './Register';
import Login from './Login';
import Welcome from './Welcome';
import AddPersonForm from './AddPersonForm';
import StatusUploader from './StatusUploader'; // ✅ NEW
import Profile from './Profile'; 

function App() {
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  if (loadingAuth) return <div>Checking auth...</div>;

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/login" element={!user ? <Login /> : <Navigate to="/chat" replace />} />
        <Route path="/register" element={!user ? <Register /> : <Navigate to="/chat" replace />} />
        <Route path="/chat" element={user ? <Chat /> : <Navigate to="/register" replace />} />
        <Route path="/AddPersonForm" element={<AddPersonForm />} />
        <Route path="/status" element={user ? <StatusUploader /> : <Navigate to="/login" replace />} /> {/* ✅ NEW */}
        <Route path="/profile" element={user ? <Profile /> : <Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
