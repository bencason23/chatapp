import React, { useEffect, useState } from 'react';
import { auth, db, storage } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import './Profile.css';

const Profile = () => {
  const [user, setUser] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  const navigate = useNavigate();

  const [formState, setFormState] = useState({
    name: '',
    photoURL: '',
    isOnline: true,
    hideLastSeen: false,
  });

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);

        try {
          const docRef = doc(db, 'profiles', currentUser.uid);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const data = docSnap.data();
            setProfileData(data);
            setFormState({
              name: data.name || '',
              photoURL: data.photoURL || '',
              isOnline: data.isOnline ?? true,
              hideLastSeen: data.hideLastSeen ?? false,
            });
          }
        } catch (err) {
          console.error('Error fetching profile:', err);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/Login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormState((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !user) return;

    const storageRef = ref(storage, `profilePictures/${user.uid}`);
    setUploading(true);

    try {
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      setFormState((prev) => ({ ...prev, photoURL: downloadURL }));
    } catch (err) {
      console.error('Image upload error:', err);
    }

    setUploading(false);
  };

  const handleSave = async () => {
    if (!user) return;

    const updatedData = {
      name: formState.name,
      photoURL: formState.photoURL,
      email: user.email,
      isOnline: formState.isOnline,
      hideLastSeen: formState.hideLastSeen,
    };

    try {
      await setDoc(doc(db, 'profiles', user.uid), updatedData);
      setProfileData(updatedData);
      setIsEditing(false);
    } catch (err) {
      console.error('Error saving profile:', err);
    }
  };

  if (!user) return <div className="profile-container">Loading profile...</div>;

  const profileImage = formState.photoURL || profileData?.photoURL || user.photoURL || '/default-avatar.png';
  const displayName = formState.name || profileData?.name || user.displayName || 'No Name';
  const email = profileData?.email || user.email;

  return (
    <div className={`profile-container ${darkMode ? 'dark-mode' : ''}`}>
      <div className="profile-content">
        <div className="profile-header">
          <div className="profile-avatar-container">
            <img 
              src={profileImage} 
              alt="Profile" 
              className="profile-avatar"
            />
            {isEditing && (
              <div className="avatar-upload-overlay">
                <label htmlFor="avatar-upload" className="upload-label">
                  📷 Change
                </label>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                {uploading && <div className="uploading-indicator">Uploading...</div>}
              </div>
            )}
          </div>
          <h2 className="profile-name">{displayName}</h2>
        </div>

        <div className="profile-details">
          {isEditing ? (
            <>
              <div className="profile-field">
                <label>Name:</label>
                <input
                  type="text"
                  name="name"
                  value={formState.name}
                  onChange={handleChange}
                  className="profile-input"
                />
              </div>

              <div className="profile-field">
                <label>Online Status:</label>
                <div className="checkbox-container">
                  <input
                    type="checkbox"
                    name="isOnline"
                    checked={formState.isOnline}
                    onChange={handleChange}
                    id="isOnline"
                  />
                  <label htmlFor="isOnline" className="checkbox-label">
                    {formState.isOnline ? 'Online' : 'Offline'}
                  </label>
                </div>
              </div>

              <div className="profile-field">
                <label>Hide Last Seen:</label>
                <div className="checkbox-container">
                  <input
                    type="checkbox"
                    name="hideLastSeen"
                    checked={formState.hideLastSeen}
                    onChange={handleChange}
                    id="hideLastSeen"
                  />
                  <label htmlFor="hideLastSeen" className="checkbox-label">
                    {formState.hideLastSeen ? 'Hidden' : 'Visible'}
                  </label>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="profile-field">
                <label>Email:</label>
                <span className="profile-value">{email}</span>
              </div>

              <div className="profile-field">
                <label>Online Status:</label>
                <span className="profile-value">
                  {profileData?.isOnline ? 'Online' : 'Offline'}
                </span>
              </div>

              <div className="profile-field">
                <label>Last Seen Visibility:</label>
                <span className="profile-value">
                  {profileData?.hideLastSeen ? 'Hidden' : 'Visible'}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="profile-settings">
          <div className="setting-item">
            <span>Dark Mode</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={darkMode}
                onChange={() => setDarkMode((prev) => !prev)}
              />
              <span className="slider round"></span>
            </label>
          </div>
        </div>

        <div className="profile-actions">
          {isEditing ? (
            <>
              <button className="btn save-btn" onClick={handleSave}>
                Save Changes
              </button>
              <button className="btn cancel-btn" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button className="btn edit-btn" onClick={() => setIsEditing(true)}>
              Edit Profile
            </button>
          )}
          <button className="btn logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
};

export default Profile;