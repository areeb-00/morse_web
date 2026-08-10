import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_AVATAR,
  fetchConversations,
  fetchMessages,
  formatTimestamp,
  searchUsers,
  sendMessage,
} from '../lib/platform';
import { supabase } from '../lib/supabaseClient';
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
  const selectedContactId = selectedContact?.id || '';

  const encodedPreview = englishToMorse(draftMessage);
  const activeDirectory = searchQuery.trim().length >= 2 ? directoryResults : conversations;

  const refreshConversationList = useCallback(async () => {
    if (!user?.id) return;
    setLoadingList(true);
    setError('');
    try {
      const data = await fetchConversations(user.id);
      setConversations(data);
      if (!selectedContactId && data.length > 0) {
        setSelectedContact(data[0]);
      }
    } catch (err) {
      console.error('Unable to load conversations:', err);
      setError('Unable to load conversations right now.');
    } finally {
      setLoadingList(false);
    }
  }, [user?.id, selectedContactId]);

  const loadThread = useCallback(async () => {
    if (!selectedContactId || !user?.id) {
      setMessages([]);
      return;
    }
    setLoadingThread(true);
    setError('');
    try {
      const data = await fetchMessages(user.id, selectedContactId);
      setMessages(data);
    } catch (err) {
      console.error('Unable to load thread:', err);
      setError('Unable to load this conversation.');
    } finally {
      setLoadingThread(false);
    }
  }, [selectedContactId, user?.id]);

  useEffect(() => {
    refreshConversationList();
  }, [refreshConversationList]);

  useEffect(() => {
    if (!user?.id || searchQuery.trim().length < 2) {
      setDirectoryResults([]);
      return undefined;
    }
    const timeoutId = window.setTimeout(async () => {
      try {
        const results = await searchUsers(searchQuery, user.id);
        setDirectoryResults(results);
      } catch (err) {
        console.error('Search failed:', err);
      }
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [searchQuery, user?.id]);

  useEffect(() => {
    loadThread();
  }, [loadThread]);

  useEffect(() => {
    if (!user?.id || !selectedContactId) return undefined;

    const channel = supabase
      .channel(`messages:${user.id}:${selectedContactId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const newMsg = payload.new;
          if (newMsg.sender_id !== selectedContactId && newMsg.recipient_id !== selectedContactId) return;
          setMessages((current) => {
            if (current.some((m) => m.id === newMsg.id)) return current;
            return [...current, {
              id: newMsg.id,
              senderId: newMsg.sender_id,
              recipientId: newMsg.recipient_id,
              morseCode: newMsg.morse_code,
              originalEnglish: newMsg.original_english,
              timestamp: newMsg.created_at,
            }];
          });
          if (newMsg.sender_id !== user.id) {
            playAudioTone('.');
          }
          refreshConversationList();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, selectedContactId, refreshConversationList]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!draftMessage.trim() || !selectedContact) return;

    try {
      const newMsg = await sendMessage(
        user.id,
        selectedContact.id,
        englishToMorse(draftMessage),
        draftMessage.trim()
      );
      setMessages((current) => [...current, newMsg]);
      setDraftMessage('');
      await refreshConversationList();
    } catch (err) {
      console.error('Unable to send message:', err);
      setError(err.message || 'Unable to send that message right now.');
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
              key={contact.id}
              type="button"
              className={`conversation-tile ${selectedContactId === contact.id ? 'active' : ''}`}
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
              <span>Search by handle to start a thread.</span>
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
                  const messageId = message.id || `msg-${index}`;
                  const isSent = message.senderId === user.id;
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
