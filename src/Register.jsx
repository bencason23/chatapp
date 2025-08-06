import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from './firebase';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './Register.css';

const Register = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();

    if (!firstName || !lastName || !email || !password) {
      toast.warning('⚠️ Please fill in all fields.');
      return;
    }

    setIsLoading(true);

    try {
      // Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await sendEmailVerification(user);

      // Upload image to imgbb if provided
      let photoURL = `https://ui-avatars.com/api/?name=${firstName}+${lastName}&background=random`;
      if (photo) {
        const formData = new FormData();
        formData.append('image', photo);
        const response = await fetch(
          `https://api.imgbb.com/1/upload?key=1d21fa73090e662570bc92f77d672228`,
          {
            method: 'POST',
            body: formData,
          }
        );
        const data = await response.json();
        if (data?.data?.url) {
          photoURL = data.data.url;
        }
      }

      // Save to Firestore: users
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        firstName,
        lastName,
        email,
        createdAt: serverTimestamp(),
        online: true,
        verified: false,
        lastSeen: false,
        typingTo: false,
        photoURL,
      });

      // Save to Firestore: profiles
      await setDoc(doc(db, 'profiles', user.uid), {
        uid: user.uid,
        firstName,
        lastName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
      });

      toast.success('✅ Registration successful! Check email to verify.');
      setTimeout(() => navigate('/Login'), 3000);
    } catch (error) {
      toast.error(`❌ ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="register-container">
      <h2 className="register-title">Register</h2>
      <form className="register-form" onSubmit={handleRegister}>
        <input
          type="text"
          className="register-input"
          placeholder="First Name"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          required
        />
        <input
          type="text"
          className="register-input"
          placeholder="Last Name"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          required
        />
        <input
          type="email"
          className="register-input"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div className="password-wrapper">
          <input
            type={showPassword ? 'text' : 'password'}
            className="register-input"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <span
            className="toggle-password"
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? '🙈' : '👁️'}
          </span>
        </div>

        <input
          type="file"
          accept="image/*"
          className="register-input"
          onChange={(e) => setPhoto(e.target.files[0])}
        />

        <button type="submit" className="register-button" disabled={isLoading}>
          {isLoading ? 'Registering...' : 'Register'}
        </button>
      </form>

      <button className="back-button" onClick={() => navigate('/Login')}>
        ← Back to Login
      </button>

      <ToastContainer position="top-center" />
    </div>
  );
};

export default Register;
