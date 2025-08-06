import React, { useState, useEffect } from 'react';
import './New.css';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

const AddPersonForm = () => {
  const [user, setUser] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [sync, setSync] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email || !user) {
      setStatusMsg('⚠️ Email and user must be present.');
      return;
    }

    try {
      const userContactsRef = collection(db, 'users', user.uid, 'contacts');
      const q = query(userContactsRef, where('email', '==', email));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        setStatusMsg('⚠️ Contact with this email already exists.');
        return;
      }

      const newContact = {
        name: `${firstName} ${lastName}`.trim(),
        email,
        sync,
        createdAt: new Date(),
      };

      await addDoc(userContactsRef, newContact);

      setFirstName('');
      setLastName('');
      setEmail('');
      setSync(false);
      setStatusMsg('✅ Contact saved successfully!');
    } catch (error) {
      console.error('Error saving contact:', error);
      setStatusMsg('❌ Failed to save contact.');
    }
  };

  return (
    <div className="form-container">
      <h2>Add New Person</h2>
      <form onSubmit={handleSubmit} className="fancy-form">
        <input
          type="text"
          placeholder="First Name"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Last Name"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          required
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={sync}
            onChange={(e) => setSync(e.target.checked)}
          />
          Sync Contact
        </label>
        <button type="submit">Add Contact</button>
      </form>
      {statusMsg && <p className="status">{statusMsg}</p>}
    </div>
  );
};

export default AddPersonForm;