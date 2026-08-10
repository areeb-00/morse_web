import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GAME_LIBRARY } from '../data/academy';
import { buildGameRound, formatClock } from '../lib/platform';
import {
  normalizeEnglish,
  normalizeMorse,
  playAudioTone,
  playMorseSequence,
} from '../lib/morse';

function GameArena({ progress, saveProgress }) {
  const [activeGameId, setActiveGameId] = useState(GAME_LIBRARY[0].id);
  const [round, setRound] = useState(() => buildGameRound(GAME_LIBRARY[0].id));
  const [response, setResponse] = useState('');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_LIBRARY[0].duration);
  const [gameRunning, setGameRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Choose a challenge and start when you are ready.');
  const [lastScore, setLastScore] = useState(null);
  const scoreRef = useRef(0);

  const activeGame = GAME_LIBRARY.find((game) => game.id === activeGameId) || GAME_LIBRARY[0];
  const bestScore = progress.bestScores[activeGameId] || 0;

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const performFinishGame = async (finalScore = scoreRef.current) => {
    setGameRunning(false);
    setLastScore(finalScore);
    setStatusMessage(`Run complete. You scored ${finalScore} ${activeGame.scoreLabel}.`);

    await saveProgress({
      practiceSessions: progress.practiceSessions + 1,
      lastPlayedGame: activeGameId,
      streak: finalScore > 0 ? progress.streak + 1 : 0,
      accuracy: Math.max(0, Math.min(100, progress.accuracy + Math.min(finalScore, 5))),
      bestScores: {
        ...progress.bestScores,
        [activeGameId]: Math.max(bestScore, finalScore),
      },
    });
  };

  const performFinishGameCb = useCallback(
    (finalScore = scoreRef.current) => {
      void performFinishGame(finalScore);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeGameId, activeGame.scoreLabel, activeGame.duration, progress, bestScore]
  );

  useEffect(() => {
    if (!gameRunning) {
      setRound(buildGameRound(activeGameId));
      setResponse('');
      setTimeLeft(activeGame.duration);
      return;
    }

    if (timeLeft <= 0) {
      performFinishGameCb(scoreRef.current);
      return;
    }

    const timerId = window.setTimeout(() => {
      setTimeLeft((current) => current - 1);
    }, 1000);

    return () => window.clearTimeout(timerId);
  }, [gameRunning, timeLeft, activeGameId, activeGame.duration, performFinishGameCb]);

  const startGame = (nextGameId = activeGameId) => {
    const selectedGame = GAME_LIBRARY.find((game) => game.id === nextGameId) || GAME_LIBRARY[0];
    setActiveGameId(nextGameId);
    setRound(buildGameRound(nextGameId));
    setResponse('');
    setScore(0);
    scoreRef.current = 0;
    setTimeLeft(selectedGame.duration);
    setLastScore(null);
    setStatusMessage(selectedGame.instructions);
    setGameRunning(true);
  };

  const submitAnswer = () => {
    if (!gameRunning || !round) {
      return;
    }

    const submittedValue =
      activeGameId === 'signalSprint'
        ? normalizeMorse(response)
        : activeGameId === 'buildSignal'
          ? normalizeMorse(response)
          : normalizeEnglish(response);
    const expectedValue =
      activeGameId === 'signalSprint'
        ? normalizeMorse(round.answer)
        : activeGameId === 'buildSignal'
          ? normalizeMorse(round.answer)
          : normalizeEnglish(round.answer);
    const isCorrect = submittedValue === expectedValue;

    if (isCorrect) {
      setScore((current) => current + 1);
      setStatusMessage('Correct. Loading the next prompt.');
      playAudioTone('.');
    } else {
      setStatusMessage(`Expected: ${round.answer}`);
      playAudioTone('-');
    }

    setResponse('');
    setRound(buildGameRound(activeGameId));
  };

  const chooseSignal = (choice) => {
    if (!gameRunning || !round) {
      return;
    }

    const isCorrect = normalizeMorse(choice) === normalizeMorse(round.answer);

    if (isCorrect) {
      setScore((current) => current + 1);
      setStatusMessage('Correct. Loading the next prompt.');
      playAudioTone('.');
    } else {
      setStatusMessage(`Expected: ${round.answer}`);
      playAudioTone('-');
    }

    setRound(buildGameRound(activeGameId));
  };

  return (
    <div className="two-column-grid game-layout">
      <section className="surface-card game-catalog-card">
        <div className="game-catalog-header">
          <div>
            <p className="eyebrow">Game modes</p>
            <h2 className="section-title">Timed challenge arena</h2>
            <p className="section-copy">
              These are the new practice games you asked for: one decoding race, one rapid
              recognition challenge, and one build-it-yourself encoder.
            </p>
          </div>

          <div className="game-wave-graphic" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="game-list roomy-game-list">
          {GAME_LIBRARY.map((game) => (
            <button
              key={game.id}
              type="button"
              className={`game-tile ${activeGameId === game.id ? 'active' : ''}`}
              onClick={() => {
                setActiveGameId(game.id);
                if (gameRunning) {
                  startGame(game.id);
                }
              }}
            >
              <div className="game-tile-copy">
                <strong>{game.title}</strong>
                <span>{game.description}</span>
              </div>
              <span className="tag game-best-tag">Best {progress.bestScores[game.id] || 0}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="surface-card game-stage">
        <div className="game-stage-top">
          <div>
            <p className="eyebrow">{activeGame.title}</p>
            <h2 className="section-title">{activeGame.description}</h2>
          </div>
          <div className="game-status-cluster">
            <span className="timer-pill">{formatClock(timeLeft)}</span>
            <span className="tag">Score {score}</span>
            <span className="tag">Best {bestScore}</span>
          </div>
        </div>

        <p className="section-copy">{activeGame.instructions}</p>

        <div className="prompt-stage game-prompt-stage">
          <div className="prompt-stage-copy">
            <span className="practice-label">Current prompt</span>
            <strong className="prompt-value">{round.prompt}</strong>
          </div>

          <div className="button-row compact-row">
            <button
              type="button"
              className="action-button secondary compact"
              onClick={() => playMorseSequence(round.playable)}
            >
              Play tone
            </button>
            {!gameRunning ? (
              <button type="button" className="action-button compact" onClick={() => startGame(activeGameId)}>
                Start run
              </button>
            ) : (
              <button
                type="button"
                className="action-button ghost compact"
                onClick={() => {
                  void performFinishGame(scoreRef.current);
                }}
              >
                End run
              </button>
            )}
          </div>
        </div>

        {activeGameId === 'signalSprint' ? (
          <div className="choice-grid roomy-choice-grid">
            {round.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                className="choice-button"
                onClick={() => chooseSignal(choice)}
                disabled={!gameRunning}
              >
                {choice}
              </button>
            ))}
          </div>
        ) : (
          <form
            className="form-stack game-response-form"
            onSubmit={(event) => {
              event.preventDefault();
              submitAnswer();
            }}
          >
            <label className="field-label" htmlFor="game-response">
              {activeGameId === 'buildSignal' ? 'Type the Morse code' : 'Type the English word'}
            </label>
            <input
              id="game-response"
              className="text-input"
              type="text"
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder={activeGameId === 'buildSignal' ? '.- -...' : 'HELLO'}
              disabled={!gameRunning}
            />
            <button type="submit" className="action-button" disabled={!gameRunning}>
              Submit answer
            </button>
          </form>
        )}

        <div className="feedback-banner info">{statusMessage}</div>

        {lastScore !== null && !gameRunning && (
          <div className="callout-card subtle">
            <strong>Last result</strong>
            <p>
              You finished with {lastScore} {activeGame.scoreLabel}. Try another round or switch to
              a different challenge mode.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default GameArena;
