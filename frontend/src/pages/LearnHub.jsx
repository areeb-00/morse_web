import React, { useEffect, useState } from 'react';
import { LESSONS } from '../data/academy';
import {
  computeLessonMastery,
  computeMasteryAverage,
  pickRandom,
} from '../lib/platform';
import {
  englishToMorse,
  normalizeEnglish,
  normalizeMorse,
  playMorseSequence,
} from '../lib/morse';

function LearnHub({ progress, saveProgress }) {
  const [activeLessonId, setActiveLessonId] = useState(progress.lastLessonId || LESSONS[0].id);
  const [practiceMode, setPracticeMode] = useState('encode');
  const [practicePrompt, setPracticePrompt] = useState(LESSONS[0].practiceWords[0]);
  const [practiceInput, setPracticeInput] = useState('');
  const [feedback, setFeedback] = useState(null);

  const activeLesson = LESSONS.find((lesson) => lesson.id === activeLessonId) || LESSONS[0];
  const isCompleted = progress.lessonsCompleted.includes(activeLesson.id);
  const masteryAverage = computeMasteryAverage(progress);

  useEffect(() => {
    setPracticePrompt(pickRandom(activeLesson.practiceWords));
    setPracticeInput('');
    setFeedback(null);
  }, [activeLesson, practiceMode]);

  const refreshPrompt = () => {
    setPracticePrompt(pickRandom(activeLesson.practiceWords));
    setPracticeInput('');
    setFeedback(null);
  };

  const handlePracticeSubmit = async (event) => {
    event.preventDefault();

    if (!practiceInput.trim()) {
      setFeedback({ type: 'error', message: 'Enter an answer before checking it.' });
      return;
    }

    const expectedAnswer =
      practiceMode === 'encode'
        ? normalizeMorse(englishToMorse(practicePrompt))
        : normalizeEnglish(practicePrompt);
    const submittedAnswer =
      practiceMode === 'encode'
        ? normalizeMorse(practiceInput)
        : normalizeEnglish(practiceInput);
    const isCorrect = expectedAnswer === submittedAnswer;
    const completedLessons = isCorrect
      ? Array.from(new Set([...progress.lessonsCompleted, activeLesson.id]))
      : progress.lessonsCompleted;

    setFeedback({
      type: isCorrect ? 'success' : 'error',
      message: isCorrect
        ? 'Correct. This lesson has been counted toward your academy progress.'
        : `Not quite. Expected: ${expectedAnswer}`,
    });

    await saveProgress({
      lessonsCompleted: completedLessons,
      lastLessonId: activeLesson.id,
      practiceSessions: progress.practiceSessions + 1,
      streak: isCorrect ? progress.streak + 1 : 0,
      accuracy: Math.max(0, Math.min(100, progress.accuracy + (isCorrect ? 6 : -4))),
      mastery: computeLessonMastery(completedLessons),
    });
  };

  return (
    <div className="three-column-layout learn-layout">
      <aside className="surface-card lesson-sidebar">
        <div className="sidebar-headline lesson-sidebar-headline">
          <div>
            <p className="eyebrow">Academy map</p>
            <h2 className="section-title">Lesson tracks</h2>
          </div>
          <div className="mini-signal-stack" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="lesson-list">
          {LESSONS.map((lesson) => {
            const lessonDone = progress.lessonsCompleted.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                className={`lesson-item ${lesson.id === activeLesson.id ? 'active' : ''}`}
                onClick={() => setActiveLessonId(lesson.id)}
              >
                <span className="lesson-item-title">{lesson.title}</span>
                <span className="lesson-item-meta">
                  {lesson.track} • {lessonDone ? 'complete' : 'in progress'}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="surface-card lesson-main">
        <div className="lesson-main-header">
          <div>
            <p className="eyebrow">{activeLesson.track}</p>
            <div className="title-row">
              <h2 className="section-title">{activeLesson.title}</h2>
              {isCompleted && <span className="tag success">Completed</span>}
            </div>
            <p className="section-copy">{activeLesson.summary}</p>
          </div>

          <div className="lesson-orbit" aria-hidden="true">
            <span className="lesson-orbit-ring ring-a" />
            <span className="lesson-orbit-ring ring-b" />
            <span className="lesson-orbit-node orbit-node-a" />
            <span className="lesson-orbit-node orbit-node-b" />
            <span className="lesson-orbit-node orbit-node-c" />
          </div>
        </div>

        <div className="callout-card lesson-memory-card">
          <strong>Memory tip</strong>
          <p>{activeLesson.mnemonic}</p>
        </div>

        <div className="chip-grid lesson-chip-grid">
          {activeLesson.characters.map((character) => (
            <button
              key={character}
              type="button"
              className="signal-chip"
              onClick={() => playMorseSequence(englishToMorse(character))}
            >
              <span>{character}</span>
              <strong>{englishToMorse(character)}</strong>
            </button>
          ))}
        </div>

        <div className="surface-card nested-card practice-card">
          <div className="title-row compact practice-card-top">
            <div>
              <p className="eyebrow">Practice</p>
              <h3 className="section-subtitle">Switch between encoding and decoding</h3>
            </div>
            <div className="segmented-control">
              <button
                type="button"
                className={`segment ${practiceMode === 'encode' ? 'active' : ''}`}
                onClick={() => setPracticeMode('encode')}
              >
                Encode
              </button>
              <button
                type="button"
                className={`segment ${practiceMode === 'decode' ? 'active' : ''}`}
                onClick={() => setPracticeMode('decode')}
              >
                Decode
              </button>
            </div>
          </div>

          <div className="practice-prompt practice-prompt-open">
            <div className="practice-prompt-copy">
              <span className="practice-label">Prompt</span>
              <strong className="practice-value">
                {practiceMode === 'encode' ? practicePrompt : englishToMorse(practicePrompt)}
              </strong>
            </div>
            <div className="button-row compact-row practice-actions">
              <button
                type="button"
                className="action-button secondary compact"
                onClick={() => playMorseSequence(englishToMorse(practicePrompt))}
              >
                Play prompt
              </button>
              <button type="button" className="action-button ghost compact" onClick={refreshPrompt}>
                New prompt
              </button>
            </div>
          </div>

          <form className="form-stack practice-form" onSubmit={handlePracticeSubmit}>
            <label className="field-label" htmlFor="practice-answer">
              {practiceMode === 'encode' ? 'Type the Morse translation' : 'Type the English answer'}
            </label>
            <input
              id="practice-answer"
              className="text-input"
              type="text"
              value={practiceInput}
              onChange={(event) => setPracticeInput(event.target.value)}
              placeholder={practiceMode === 'encode' ? '.- / -...' : 'HELLO'}
            />
            <button type="submit" className="action-button">
              Check answer
            </button>
          </form>

          {feedback && <div className={`feedback-banner ${feedback.type}`}>{feedback.message}</div>}
        </div>
      </section>

      <aside className="surface-card progress-sidebar">
        <p className="eyebrow">Progress</p>
        <h2 className="section-title">Academy snapshot</h2>

        <div className="score-list vertical progress-cards">
          <div>
            <strong>{masteryAverage}%</strong>
            <span>overall mastery</span>
          </div>
          <div>
            <strong>{progress.streak}</strong>
            <span>current streak</span>
          </div>
          <div>
            <strong>{progress.accuracy}%</strong>
            <span>accuracy estimate</span>
          </div>
        </div>

        <div className="mini-bars">
          <div>
            <span>Letters</span>
            <strong>{progress.mastery.letters}%</strong>
          </div>
          <div>
            <span>Numbers</span>
            <strong>{progress.mastery.numbers}%</strong>
          </div>
          <div>
            <span>Phrases</span>
            <strong>{progress.mastery.phrases}%</strong>
          </div>
        </div>

        <div className="callout-card subtle progress-rhythm-card">
          <strong>Suggested rhythm</strong>
          <p>Do one lesson check, then one timed game, then one live lab transmission to reinforce recall.</p>
        </div>
      </aside>
    </div>
  );
}

export default LearnHub;
