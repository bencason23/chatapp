import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  sendEmailVerification,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from './firebase';
import { Link } from 'react-router-dom';
import './Login.css';

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailResent, setEmailResent] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setEmailResent(false);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, form.email, form.password);
      const user = userCredential.user;

      if (user.emailVerified) {
        alert('Login successful!');
        // Redirect to chat or dashboard
      } else {
        setError('Email not verified. Please check your inbox or click below to resend the verification email.');
        await auth.signOut();
      }
    } catch (err) {
      console.error(err);
      setError('Invalid email or password.');
    }

    setLoading(false);
  };

  const resendVerificationEmail = async () => {
    try {
      const user = auth.currentUser;
      if (user && !user.emailVerified) {
        await sendEmailVerification(user);
        setEmailResent(true);
      }
    } catch (err) {
      console.error('Failed to resend verification email:', err);
      setError('Could not resend verification email.');
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      alert('Login with Google successful!');
      // Redirect to chat or dashboard
    } catch (err) {
      console.error('Google login error:', err);
      setError('Google login failed. Please try again.');
    }

    setLoading(false);
  };

  return (
    <div className="login-container">
      <h2>Login to Unify</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          name="email"
          placeholder="Email"
          required
          value={form.email}
          onChange={handleChange}
        />
        <input
          type="password"
          name="password"
          placeholder="Password"
          required
          value={form.password}
          onChange={handleChange}
        />

        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="google-login-btn"
        >
          <img
            src="https://developers.google.com/identity/images/g-logo.png"
            alt="Google logo"
            className="google-logo"
          />
          <span>{loading ? 'Processing...' : 'Login with Google'}</span>
        </button>

        {error && (
          <div className="error">
            <p>{error}</p>
            {!emailResent && (
              <button type="button" onClick={resendVerificationEmail}>
                Resend Verification Email
              </button>
            )}
            {emailResent && <p>Verification email sent. Please check your inbox.</p>}
          </div>
        )}

        {/* Register Link Button */}
        <div className="register-redirect">
          <p>Don't have an account?</p>
          <Link to="/register" className="register-btn">
            Go to Register &rarr;
          </Link>
        </div>
      </form>
    </div>
  );
};

export default Login;
