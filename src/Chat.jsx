// Chat.js
import React, { useEffect, useState, useRef } from 'react';
import CryptoJS from 'crypto-js';
import { db, auth } from './firebase';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  getDoc,
  getDocs,
  updateDoc,
  doc,
  where,
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import './Chat.css';
import { FaCog, FaUserPlus, FaMicrophone, FaStop } from 'react-icons/fa';

const SECRET_KEY = 'my-secret-key';
const DEFAULT_AVATAR = 'https://i.ibb.co/2FsfXqM/default-avatar.png';

const Chat = () => {
  const [user, setUser] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [senders, setSenders] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState({});
  const [typingStatus, setTypingStatus] = useState('');
  const [selectedUserStatus, setSelectedUserStatus] = useState(null);
  const [showProfileActions, setShowProfileActions] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const [overlayUser, setOverlayUser] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const typingTimeout = useRef(null);
  const recordingIntervalRef = useRef(null);
  const messagesEndRef = useRef(null);
  const navigate = useNavigate();

  // Scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser?.isAnonymous) {
        setUser(null);
      } else {
        setUser(currentUser);
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          setFirstName(data.firstName || '');
          setUserInfo(data);
          await updateDoc(userRef, {
            online: true,
            lastSeen: serverTimestamp(),
          });
          window.addEventListener('beforeunload', () => {
            updateDoc(userRef, {
              online: false,
              lastSeen: serverTimestamp(),
              typingTo: null,
            });
          });
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchContacts = async () => {
    if (!user) return;
    const ref = collection(db, 'users', user.uid, 'contacts');
    const snapshot = await getDocs(ref);
    const contactList = [];

    for (let contactDoc of snapshot.docs) {
      const contactEmail = contactDoc.data().email;
      let name = '', uid = '', photoURL = '';

      const userSnapshot = await getDocs(
        query(collection(db, 'users'), where('email', '==', contactEmail))
      );

      if (!userSnapshot.empty) {
        const userData = userSnapshot.docs[0].data();
        name = userData.firstName || '';
        uid = userSnapshot.docs[0].id;
        photoURL = userData.photoURL || DEFAULT_AVATAR;
      }

      contactList.push({ email: contactEmail, uid, name, photoURL, source: 'contact' });
    }

    setContacts(contactList);
  };

  const fetchSenders = async () => {
    if (!user) return;
    const msgSnapshot = await getDocs(collection(db, 'messages'));
    const sendersSet = new Set();

    msgSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.recipientEmail === user.email && data.userEmail !== user.email) {
        sendersSet.add(data.userEmail);
      }
    });

    const senderList = [];

    for (let email of sendersSet) {
      let name = '', uid = '', photoURL = '';
      const userSnapshot = await getDocs(
        query(collection(db, 'users'), where('email', '==', email))
      );

      if (!userSnapshot.empty) {
        const userData = userSnapshot.docs[0].data();
        name = userData.firstName || '';
        uid = userSnapshot.docs[0].id;
        photoURL = userData.photoURL || DEFAULT_AVATAR;
      }

      senderList.push({ email, uid, name, photoURL, source: 'message' });
    }

    setSenders(senderList);
  };

  const getCombinedUsers = () => {
    const all = [...contacts, ...senders];
    const seen = new Set();
    return all.filter((u) => {
      if (!seen.has(u.email)) {
        seen.add(u.email);
        return true;
      }
      return false;
    });
  };

  useEffect(() => {
    if (user) {
      fetchContacts();
      fetchSenders();
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'messages'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allMessages = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      const counts = {};
      for (let msg of allMessages) {
        if (msg.recipientEmail === user.email && msg.userEmail !== user.email && !msg.read) {
          counts[msg.userEmail] = (counts[msg.userEmail] || 0) + 1;
        }
      }
      setUnreadCount(counts);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!selectedUser || !user) return;

    const q = query(collection(db, 'messages'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const allMessages = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      const chatMessages = allMessages.filter(
        (m) =>
          (m.userEmail === user.email && m.recipientEmail === selectedUser.email) ||
          (m.userEmail === selectedUser.email && m.recipientEmail === user.email)
      );

      setMessages(chatMessages);

      // Mark messages as read when they're viewed
      const unread = chatMessages.filter(
        (m) => m.recipientEmail === user.email && !m.read
      );
      for (let msg of unread) {
        await updateDoc(doc(db, 'messages', msg.id), { read: true });
      }
    });

    const targetUserDoc = doc(db, 'users', selectedUser.uid);
    const unsubscribeTyping = onSnapshot(targetUserDoc, (docSnap) => {
      const data = docSnap.data();
      if (data?.typingTo === user.email) {
        setTypingStatus(`${selectedUser.name} is typing...`);
      } else {
        setTypingStatus('');
      }

      setSelectedUserStatus({
        online: data.online,
        lastSeen: data.lastSeen,
      });
    });

    return () => {
      unsubscribe();
      unsubscribeTyping();
    };
  }, [selectedUser, user]);

  const decryptMessage = (ciphertext) => {
    try {
      const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_KEY);
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch {
      return '❌ Decryption failed';
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatLastSeen = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    const options = {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    };
    return date.toLocaleString(undefined, options);
  };

  const formatRecordingTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const sendMessage = async () => {
    if (!input.trim() || !user || !selectedUser) return;
    const encrypted = CryptoJS.AES.encrypt(input, SECRET_KEY).toString();
    await addDoc(collection(db, 'messages'), {
      userId: user.uid,
      userEmail: user.email,
      userPhotoURL: user.photoURL || DEFAULT_AVATAR,
      recipientEmail: selectedUser.email,
      encrypted,
      delivered: true,
      read: false,
      createdAt: serverTimestamp(),
    });
    setInput('');
    await updateDoc(doc(db, 'users', user.uid), { typingTo: null });
  };

  const sendAudioMessage = async (audioBlob) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Audio = reader.result;
      await addDoc(collection(db, 'messages'), {
        userId: user.uid,
        userEmail: user.email,
        userPhotoURL: user.photoURL || DEFAULT_AVATAR,
        recipientEmail: selectedUser.email,
        audio: base64Audio,
        delivered: true,
        read: false,
        createdAt: serverTimestamp(),
      });
    };
    reader.readAsDataURL(audioBlob);
  };

  const handleTyping = async (e) => {
    setInput(e.target.value);
    if (!user || !selectedUser) return;
    await updateDoc(doc(db, 'users', user.uid), { typingTo: selectedUser.email });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(async () => {
      await updateDoc(doc(db, 'users', user.uid), { typingTo: null });
    }, 1500);
  };

  const handleLogout = async () => {
    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          online: false,
          lastSeen: serverTimestamp(),
          typingTo: null,
        });
      } catch (e) {
        console.error('Logout update error:', e);
      }
    }
    await signOut(auth);
    navigate('/Login');
  };

  const startRecording = async () => {
    if (!selectedUser) return;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      setRecordingTime(0);
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        audioChunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        clearInterval(recordingIntervalRef.current);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await sendAudioMessage(audioBlob);
        setIsRecording(false);
        setRecordingTime(0);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      
      // Start timer
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    stopRecording();
    setIsRecording(false);
    setRecordingTime(0);
    audioChunksRef.current = [];
  };

  const handleAddPerson = () => navigate('/AddPersonForm');
  const handleOpenProfile = () => navigate('/profile');

  const users = getCombinedUsers();

  return (
    <div className="chat-wrapper">
      <aside className="sidebar">
        <div className="sidebar-actions">
          <button className="settings-btn" onClick={handleOpenProfile}><FaCog /></button>
        </div>
        <h3>Chats</h3>
        <ul>
          {users.map((u, index) => {
            const isActive = selectedUser?.email === u.email;
            const unread = unreadCount[u.email] || 0;
            return (
              <li key={index} className={isActive ? 'active' : ''}>
                <div>
                  <img
                    src={u.photoURL || DEFAULT_AVATAR}
                    alt="avatar"
                    className="avatar"
                    onClick={() => {
                      setOverlayUser(u);
                      setShowOverlay(true);
                    }}
                  />
                  <strong onClick={() => setSelectedUser(u)}>{u.name}</strong>
                  {unread > 0 && !isActive && <span className="unread-badge">{unread}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="chat-container">
        {selectedUser ? (
          <>
            <div className="chat-header">
              <img
                src={selectedUser.photoURL || DEFAULT_AVATAR}
                alt="avatar"
                className="avatar"
                onClick={() => setShowProfileActions(!showProfileActions)}
              />
              <div>
                <strong>{selectedUser.name}</strong>
                <div className="status">
                  {typingStatus || (
                    selectedUserStatus?.online
                      ? '🟢 Online'
                      : `🕒 Last seen: ${formatLastSeen(selectedUserStatus?.lastSeen)}`
                  )}
                </div>
              </div>
            </div>

            <div className="chat-box">
              {messages.map((msg) => {
                const isSender = msg.userEmail === user?.email;
                const time = formatTimestamp(msg.createdAt);
                
                // Read receipt logic
                let readStatus = '';
                if (isSender) {
                  if (msg.read) {
                    readStatus = '✔✔'; // Blue ticks for read messages
                  } else if (msg.delivered) {
                    readStatus = '✔'; // Single tick for delivered but not read
                  }
                }

                if (msg.audio) {
                  return (
                    <div key={msg.id} className={`message ${isSender ? 'sent' : 'received'}`}>
                      <div className="bubble">
                        <audio controls src={msg.audio} />
                        <span className="time">
                          {time} 
                          {isSender && (
                            <span className={`read-status ${msg.read ? 'read' : ''}`}>
                              {readStatus}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                }

                const decrypted = decryptMessage(msg.encrypted);
                return (
                  <div key={msg.id} className={`message ${isSender ? 'sent' : 'received'}`}>
                    <div className="bubble">
                      {decrypted}
                      <span className="time">
                        {time} 
                        {isSender && (
                          <span className={`read-status ${msg.read ? 'read' : ''}`}>
                            {readStatus}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <button className="add-contact-float-inside" onClick={handleAddPerson}>
              <FaUserPlus style={{ marginRight: "8px" }} /> Add Contact
            </button>

            <div className="input-box">
              {isRecording ? (
                <div className="recording-box">
                  <span className="recording-time">{formatRecordingTime(recordingTime)}</span>
                  <button onClick={stopRecording} className="stop-recording-btn">
                    <FaStop />
                  </button>
                  <button onClick={cancelRecording} className="cancel-recording-btn">
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    placeholder="Type a message"
                    value={input}
                    onChange={handleTyping}
                    disabled={!selectedUser}
                  />
                  <button 
                    onClick={startRecording} 
                    disabled={!selectedUser}
                    className="record-btn"
                  >
                    <FaMicrophone />
                  </button>
                  <button onClick={sendMessage} disabled={!selectedUser || !input.trim()}>
                    Send
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <p className="chat-placeholder">Select a user to start chatting</p>
        )}
      </div>

      {/* Contact Overlay */}
      {showOverlay && overlayUser && (
        <div className="overlay">
          <div className="overlay-content">
            <button className="close-btn" onClick={() => setShowOverlay(false)}>X</button>
            <img
              src={overlayUser.photoURL || DEFAULT_AVATAR}
              alt="avatar"
              className="overlay-avatar"
            />
            <h3>{overlayUser.name}</h3>
            <p>Email: {overlayUser.email}</p>

            <div className="overlay-actions">
              <button onClick={() => alert("Edit name functionality coming soon")}>✏️ Edit Name</button>
              <button onClick={() => alert("Block contact functionality coming soon")}>🚫 Block Contact</button>
              <button onClick={() => alert("Report contact functionality coming soon")}>⚠️ Report Contact</button>
              <button onClick={() => alert("Mute notifications functionality coming soon")}>🔕 Mute Notifications</button>
            </div>

            <button className="chat-btn" onClick={() => {
              setSelectedUser(overlayUser);
              setShowOverlay(false);
            }}>
              💬 Chat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;