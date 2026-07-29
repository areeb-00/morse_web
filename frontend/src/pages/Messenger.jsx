import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  API_ROOT,
  DEFAULT_AVATAR,
  buildAuthRequest,
  formatTimestamp,
  socket,
} from '../lib/platform';
import { englishToMorse, morseToEnglish, playAudioTone, playMorseSequence } from '../lib/morse';

function Messenger({ user, profile }) {
  const [conversations, setConversations] = useState([]);
  const [directoryResults, setDirectoryResults] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [showTranslations, setShowTranslations] = useState({});
  const [loadingList, setLoadingList] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState('');
  const threadEndRef = useRef(null);
  const selectedUsername = selectedContact?.username || '';

  const encodedPreview = englishToMorse(draftMessage);
  const activeDirectory = searchQuery.trim().length >= 2 ? directoryResults : conversations;

  const refreshConversationList = async () => {
    if (!user || !profile?.username) {
      return;
    }

    setLoadingList(true);
    setError('');

    try {
      const request = await buildAuthRequest(user);
      const response = await axios.get(`${API_ROOT}/users/conversations/all`, request);
      setConversations(response.data);

      if (!selectedUsername && response.data.length > 0) {
        setSelectedContact(response.data[0]);
      }
    } catch (requestError) {
      console.error('Unable to load conversations:', requestError);
      setError('Unable to load conversations right now.');
    } finally {
      setLoadingList(false);
    }
  };

  const loadConversations = useEffectEvent(() => {
    void refreshConversationList();
  });

  const loadThread = useEffectEvent(async () => {
    if (!selectedUsername || !profile?.username) {
      setMessages([]);
      return;
    }

    setLoadingThread(true);
    setError('');

    try {
      const request = await buildAuthRequest(user);
      const response = await axios.get(`${API_ROOT}/users/messages/${selectedUsername}`, request);
      setMessages(response.data);
    } catch (requestError) {
      console.error('Unable to load thread:', requestError);
      setError('Unable to load this conversation.');
    } finally {
      setLoadingThread(false);
    }
  });

  const handleIncomingPrivateMessage = useEffectEvent((message) => {
    if (!profile?.username) {
      return;
    }

    if (message.sender !== profile.username && message.recipient !== profile.username) {
      return;
    }

    if (selectedUsername && (message.sender === selectedUsername || message.recipient === selectedUsername)) {
      setMessages((current) => {
        if (current.some((entry) => entry._id && entry._id === message._id)) {
          return current;
        }

        return [...current, message];
      });
    }

    if (message.sender !== profile.username) {
      playAudioTone('.');
    }

    loadConversations();
  });

  useEffect(() => {
    loadConversations();
  }, [user, profile?.username]);

  useEffect(() => {
    if (!profile?.username || searchQuery.trim().length < 2) {
      setDirectoryResults([]);
      return undefined;
    }

    const timeoutId = window.setTimeout(async () => {
      try {
        const request = await buildAuthRequest(user);
        const response = await axios.get(
          `${API_ROOT}/users/search/query?q=${encodeURIComponent(searchQuery.trim())}`,
          request
        );
        setDirectoryResults(response.data);
      } catch (requestError) {
        console.error('Search failed:', requestError);
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchQuery, user, profile?.username]);

  useEffect(() => {
    void loadThread();
  }, [selectedUsername, profile?.username, user]);

  useEffect(() => {
    const listener = (message) => {
      handleIncomingPrivateMessage(message);
    };

    socket.on('private-message', listener);
    return () => socket.off('private-message', listener);
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (event) => {
    event.preventDefault();

    if (!draftMessage.trim() || !selectedContact) {
      return;
    }

    try {
      const request = await buildAuthRequest(user);
      const response = await axios.post(
        `${API_ROOT}/users/messages`,
        {
          recipient: selectedContact.username,
          morseCode: englishToMorse(draftMessage),
          originalEnglish: draftMessage.trim(),
        },
        request
      );

      setMessages((current) => [...current, response.data]);
      socket.emit('private-message', response.data);
      setDraftMessage('');
      await refreshConversationList();
    } catch (requestError) {
      console.error('Unable to send message:', requestError);
      setError(requestError.response?.data?.error || 'Unable to send that message right now.');
    }
  };

  const toggleTranslation = (messageId) => {
    setShowTranslations((current) => ({
      ...current,
      [messageId]: !current[messageId],
    }));
  };

  return (
    <div className="two-column-grid messenger-layout">
      <aside className="surface-card conversation-sidebar">
        <div className="sidebar-headline">
          <p className="eyebrow">Direct chat</p>
          <h2 className="section-title">Operator messenger</h2>
        </div>

        <input
          className="text-input"
          type="text"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search handles or emails"
        />

        {loadingList && <div className="helper-text">Loading operator list...</div>}

        <div className="conversation-list">
          {activeDirectory.map((contact) => (
            <button
              key={contact.username}
              type="button"
              className={`conversation-tile ${selectedUsername === contact.username ? 'active' : ''}`}
              onClick={() => setSelectedContact(contact)}
            >
              <img
                src={contact.profilePic || DEFAULT_AVATAR}
                alt={contact.username}
                className="conversation-avatar"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_AVATAR;
                }}
              />
              <div className="conversation-copy">
                <strong>@{contact.username}</strong>
                <span>{contact.lastEnglish || contact.bio || 'Start a new Morse conversation'}</span>
              </div>
              <span className="conversation-time">{formatTimestamp(contact.lastTimestamp)}</span>
            </button>
          ))}

          {!loadingList && activeDirectory.length === 0 && (
            <div className="empty-state compact-empty">
              <strong>No operators found</strong>
              <span>Search by handle or email to start a thread.</span>
            </div>
          )}
        </div>
      </aside>

      <section className="surface-card thread-panel">
        {selectedContact ? (
          <>
            <div className="thread-header">
              <div className="thread-user">
                <img
                  src={selectedContact.profilePic || DEFAULT_AVATAR}
                  alt={selectedContact.username}
                  className="conversation-avatar"
                  onError={(event) => {
                    event.currentTarget.src = DEFAULT_AVATAR;
                  }}
                />
                <div>
                  <strong>@{selectedContact.username}</strong>
                  <span>{selectedContact.bio || 'Ready to exchange Morse messages.'}</span>
                </div>
              </div>
              <div className="button-row compact-row">
                <button
                  type="button"
                  className="action-button secondary compact"
                  onClick={() => playMorseSequence(encodedPreview || '...')}
                >
                  Play preview
                </button>
                <Link to={`/profile/${selectedContact.username}`} className="action-button ghost compact">
                  View profile
                </Link>
              </div>
            </div>

            <div className="thread-stream">
              {loadingThread ? (
                <div className="helper-text">Loading conversation...</div>
              ) : messages.length === 0 ? (
                <div className="empty-state compact-empty">
                  <strong>No messages yet</strong>
                  <span>Write in English and PulseMorse will convert it before sending.</span>
                </div>
              ) : (
                messages.map((message, index) => {
                  const messageId = message._id || `${message.timestamp}-${index}`;
                  const isSent = message.sender === profile.username;
                  const decodedText = message.originalEnglish || morseToEnglish(message.morseCode);

                  return (
                    <article key={messageId} className={`message-card ${isSent ? 'sent' : 'received'}`}>
                      <strong className="message-primary">{message.morseCode}</strong>
                      <div className="message-meta">
                        <button
                          type="button"
                          className="inline-link"
                          onClick={() => toggleTranslation(messageId)}
                        >
                          {showTranslations[messageId] ? 'Hide translation' : 'Show translation'}
                        </button>
                        <span>{formatTimestamp(message.timestamp)}</span>
                      </div>
                      {showTranslations[messageId] && (
                        <div className="translation-box">English: {decodedText}</div>
                      )}
                    </article>
                  );
                })
              )}
              <div ref={threadEndRef} />
            </div>

            <form className="composer-panel" onSubmit={handleSendMessage}>
              <label className="field-label" htmlFor="message-input">
                Message in English
              </label>
              <textarea
                id="message-input"
                className="text-area"
                value={draftMessage}
                onChange={(event) => setDraftMessage(event.target.value)}
                placeholder="Type your message here"
                rows={3}
              />
              <div className="preview-box">
                <span className="practice-label">Morse preview</span>
                <strong>{encodedPreview || 'Your Morse preview appears here.'}</strong>
              </div>
              <div className="button-row compact-row">
                <button type="submit" className="action-button">
                  Send Morse message
                </button>
                <button type="button" className="action-button ghost compact" onClick={() => setDraftMessage('SOS')}>
                  Insert SOS
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="empty-state">
            <strong>Select an operator</strong>
            <span>The redesigned messenger keeps search, preview, and thread reading inside one focused workspace.</span>
          </div>
        )}

        {error && <div className="feedback-banner error">{error}</div>}
      </section>
    </div>
  );
}

export default Messenger;
