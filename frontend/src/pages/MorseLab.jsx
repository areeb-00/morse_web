import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MORSE_CODE_DICT, englishToMorse, playAudioTone, playMorseSequence } from '../lib/morse';
import { socket } from '../lib/platform';

function MorseLab({ user, profile }) {
  const [signals, setSignals] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [activeKey, setActiveKey] = useState('');
  const streamEndRef = useRef(null);

  const appendSignal = (entry) => {
    setSignals((current) => [...current.slice(-79), entry]);
  };

  const pulseKey = (keyName) => {
    setActiveKey(keyName);
    window.setTimeout(() => setActiveKey(''), 180);
  };

  const emitSignal = (signal) => {
    const sender = profile?.username || user?.email || 'guest';
    const payload = {
      user: sender,
      signal,
      timestamp: new Date().toISOString(),
    };

    socket.emit('morse-signal', payload);
    appendSignal({ ...payload, user: 'You' });
    playAudioTone(signal);
    pulseKey(signal === '.' ? 'dot' : 'dash');
  };

  const emitSignalFromEffect = useEffectEvent((signal) => {
    emitSignal(signal);
  });

  useEffect(() => {
    const handleIncomingSignal = (payload) => {
      appendSignal(payload);
      playAudioTone(payload.signal);
    };

    socket.on('morse-signal', handleIncomingSignal);
    return () => socket.off('morse-signal', handleIncomingSignal);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        emitSignalFromEffect('.');
      }

      if (event.code === 'Enter') {
        event.preventDefault();
        emitSignalFromEffect('-');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [signals]);

  const broadcastText = () => {
    const sequence = englishToMorse(textInput);

    if (!sequence) {
      return;
    }

    let offset = 0;
    sequence.split('').forEach((character) => {
      if (character === '.' || character === '-') {
        window.setTimeout(() => emitSignal(character), offset);
        offset += character === '.' ? 140 : 320;
        return;
      }

      if (character === ' ' || character === '/') {
        offset += 180;
      }
    });

    setTextInput('');
  };

  return (
    <div className="two-column-grid lab-layout">
      <section className="surface-card">
        <p className="eyebrow">Live practice</p>
        <h2 className="section-title">Telegraph lab</h2>
        <p className="section-copy">
          The lab keeps the realtime feeling from the original project, but it now sits cleanly inside the rest of the product and shares the same visual system.
        </p>

        <div className="key-grid">
          <button
            type="button"
            className={`signal-key dot ${activeKey === 'dot' ? 'active' : ''}`}
            onMouseDown={() => emitSignal('.')}
          >
            <span>.</span>
            <small>Dot / Space</small>
          </button>
          <button
            type="button"
            className={`signal-key dash ${activeKey === 'dash' ? 'active' : ''}`}
            onMouseDown={() => emitSignal('-')}
          >
            <span>-</span>
            <small>Dash / Enter</small>
          </button>
        </div>

        <div className="surface-card nested-card">
          <label className="field-label" htmlFor="broadcast-input">
            Broadcast text as Morse
          </label>
          <input
            id="broadcast-input"
            className="text-input"
            type="text"
            value={textInput}
            onChange={(event) => setTextInput(event.target.value)}
            placeholder="HELLO WORLD"
          />
          <div className="preview-box compact-preview">
            <span className="practice-label">Preview</span>
            <strong>{englishToMorse(textInput) || 'Type a phrase to preview the transmission.'}</strong>
          </div>
          <div className="button-row compact-row">
            <button type="button" className="action-button" onClick={broadcastText}>
              Transmit phrase
            </button>
            <button
              type="button"
              className="action-button ghost compact"
              onClick={() => playMorseSequence(englishToMorse(textInput) || '...')}
            >
              Listen locally
            </button>
          </div>
        </div>

        <div className="stream-box">
          {signals.map((signal, index) => (
            <div key={`${signal.timestamp}-${index}`} className="stream-entry">
              <strong>{signal.user}</strong>
              <span>{signal.signal}</span>
            </div>
          ))}
          {signals.length === 0 && (
            <div className="empty-state compact-empty">
              <strong>No live signals yet</strong>
              <span>Use the dot and dash keys to begin the stream.</span>
            </div>
          )}
          <div ref={streamEndRef} />
        </div>
      </section>

      <aside className="surface-card">
        <p className="eyebrow">Reference</p>
        <h2 className="section-title">Tap any code to hear it</h2>
        <div className="dictionary-grid">
          {Object.entries(MORSE_CODE_DICT).map(([character, code]) => (
            <button
              key={character}
              type="button"
              className="dictionary-item"
              onClick={() => playMorseSequence(code)}
            >
              <span>{character}</span>
              <strong>{code}</strong>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}

export default MorseLab;
