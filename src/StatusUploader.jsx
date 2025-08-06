import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import './Status.css';

const StatusUploader = () => {
  const [media, setMedia] = useState(null);
  const [statusList, setStatusList] = useState([]);
  const [myStatuses, setMyStatuses] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [likes, setLikes] = useState({});

  const handleUpload = async () => {
    if (!media) return;
    const user = auth.currentUser;

    if (!user) {
      setError("You must be logged in to upload a status.");
      return;
    }

    try {
      setUploading(true);
      setError('');

      // Convert file to base64
      const toBase64 = (file) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => resolve(reader.result.split(',')[1]); // get only base64 string
          reader.onerror = (error) => reject(error);
        });

      const base64Image = await toBase64(media);
      const formData = new FormData();
      formData.append("image", base64Image);

      // Upload to ImgBB
      const imgbbApiKey = "1d21fa73090e662570bc92f77d672228";
      const res = await fetch(`https://api.imgbb.com/1/upload?key=${imgbbApiKey}`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      const imageUrl = data.data.url;

      // Save to Firestore
      await addDoc(collection(db, 'statuses'), {
        uid: user.uid,
        mediaUrl: imageUrl,
        type: media.type.includes('video') ? 'video' : 'image',
        timestamp: serverTimestamp()
      });

      setMedia(null);
      fetchStatuses();
    } catch (err) {
      console.error("Upload failed:", err);
      setError("Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const fetchStatuses = async () => {
    const snapshot = await getDocs(collection(db, 'statuses'));
    const now = Date.now();
    const validStatuses = [];

    for (let docSnap of snapshot.docs) {
      const data = docSnap.data();
      const created = data.timestamp?.seconds * 1000;

      if (!created || now - created > 24 * 60 * 60 * 1000) {
        await deleteDoc(doc(db, 'statuses', docSnap.id));
        continue;
      }

      validStatuses.push({ id: docSnap.id, ...data });
    }

    setStatusList(validStatuses);
    const uid = auth.currentUser?.uid;
    setMyStatuses(validStatuses.filter(status => status.uid === uid));
  };

  const handleDelete = async (status) => {
    try {
      await deleteDoc(doc(db, 'statuses', status.id));
      fetchStatuses();
    } catch (err) {
      console.error("Delete failed:", err);
      setError("Failed to delete status.");
    }
  };

  const toggleLike = (id) => {
    setLikes((prev) => ({
      ...prev,
      [id]: prev[id] ? prev[id] + 1 : 1
    }));
  };

  useEffect(() => {
    fetchStatuses();
  }, []);

  return (
    <div className="statusu-container">
      <div className="statusu-sidebar">
        <h3>My Statuses</h3>
        {myStatuses.length === 0 && <p>No statuses uploaded yet.</p>}
        {myStatuses.map((status) => (
          <div className="statusu-card" key={status.id}>
            {status.type === 'image' ? (
              <img src={status.mediaUrl} alt="status" />
            ) : (
              <video src={status.mediaUrl} controls />
            )}
            <p>{new Date(status.timestamp?.seconds * 1000).toLocaleString()}</p>
            <button onClick={() => handleDelete(status)}>Delete</button>
          </div>
        ))}
      </div>

      <div className="statusu-main">
        <div className="statusu-upload">
          <h2>Add Status</h2>
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setMedia(e.target.files[0])}
          />
          <button
            className="statusu-upload-btn"
            onClick={handleUpload}
            disabled={!media || uploading}
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
          {error && <p className="statusu-error">{error}</p>}
        </div>

        <h2>All Statuses</h2>
        <div className="statusu-feed">
          {statusList.length === 0 && <p>No statuses available.</p>}
          {statusList.map((status) => (
            <div className="statusu-card" key={status.id}>
              {status.type === 'image' ? (
                <img src={status.mediaUrl} alt="status" />
              ) : (
                <video src={status.mediaUrl} controls />
              )}
              <p>{new Date(status.timestamp?.seconds * 1000).toLocaleString()}</p>
              <button
                className="statusu-like-btn"
                onClick={() => toggleLike(status.id)}
              >
                ❤️
              </button>
              <span className="statusu-like-count">
                {likes[status.id] || 0}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StatusUploader;
