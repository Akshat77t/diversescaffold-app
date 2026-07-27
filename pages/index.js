import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';

function countWords(text) {
  return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
}

async function logEvent(participantId, eventType, metadata = {}) {
  try {
    await fetch('/api/log', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ participantId, eventType, metadata }),
    });
  } catch (_) {}
}

function ConsentScreen({ onConsent }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="container">
      <div className="step-indicator">DiverseScaffold Study</div>
      <h1>Welcome</h1>
      <div className="card">
        <h2>What this study involves</h2>
        <p>You will complete two short creative writing sessions, each taking about 15–20 minutes. The sessions must be at least one week apart.</p>
        <p>In each session you will write the opening paragraph of a short story, receive one round of AI feedback, and revise your paragraph once.</p>
        <p>Your writing will be used for academic research on AI writing assistance. All data is stored anonymously — your name is never recorded.</p>
        <p>Participation is voluntary. You may stop at any time.</p>
        <hr className="divider" />
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontWeight: 400 }}>
          <input
            type="checkbox"
            checked={checked}
            onChange={e => setChecked(e.target.checked)}
            style={{ marginTop: '3px', width: '18px', height: '18px', flexShrink: 0 }}
          />
          I understand what the study involves and agree to participate.
        </label>
      </div>
      <button className="btn" disabled={!checked} onClick={onConsent}>
        Continue →
      </button>
    </div>
  );
}

function QuestionnaireScreen({ participantId, onComplete }) {
  const [form, setForm] = useState({
    item_1_freewrite: '',
    item_2_drivers: '',
    item_3_convention: '',
    item_4_attraction: '',
    item_5_rejection: '',
    item_6_voice: '',
    attention_check: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const words = countWords(form.item_1_freewrite);
  const wordClass = words < 120 ? '' : words <= 200 ? 'ok' : 'over';

  function set(field) {
    return e => setForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit() {
    setError('');
    if (words < 120) return setError('Your writing sample needs at least 120 words.');
    if (words > 200) return setError('Your writing sample should be 200 words or fewer.');
    if (form.attention_check.trim().toLowerCase() !== 'blue') {
      return setError('Please check your answer to the attention question.');
    }
    const empties = ['item_2_drivers','item_3_convention','item_4_attraction','item_5_rejection','item_6_voice']
      .filter(k => form[k].trim().length < 20);
    if (empties.length > 0) return setError('Please give fuller answers to all questions (at least a sentence each).');

    setSubmitting(true);
    try {
      const res = await fetch('/api/save-questionnaire', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          participantId,
          responses: {
            item_1_freewrite: form.item_1_freewrite.trim(),
            item_2_drivers: form.item_2_drivers.trim(),
            item_3_convention: form.item_3_convention.trim(),
            item_4_attraction: form.item_4_attraction.trim(),
            item_5_rejection: form.item_5_rejection.trim(),
            item_6_voice: form.item_6_voice.trim(),
          }
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await logEvent(participantId, 'questionnaire_completed');
      onComplete();
    } catch (e) {
      setError('Something went wrong saving your responses: ' + e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container">
      <div className="step-indicator">Step 1 of 4 — About your writing</div>
      <h1>Creative identity questionnaire</h1>
      <p>Answer honestly and in your own words. There are no right or wrong answers.</p>

      <div className="card">
        <div className="field">
          <label>1. Write a short passage (120–200 words)</label>
          <p style={{ fontSize: '14px', color: '#555', marginBottom: '10px' }}>
            Write whatever comes to mind — a scene, a memory, an observation, a fragment. Write before reading the other questions. Do not edit heavily; capture your natural voice.
          </p>
          <textarea
            rows={8}
            value={form.item_1_freewrite}
            onChange={set('item_1_freewrite')}
            placeholder="Start writing here..."
          />
          <div className={`word-count ${wordClass}`}>
            {words} words {words < 120 ? `(need ${120 - words} more)` : words > 200 ? '(too long)' : '✓'}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="field">
          <label>2. When you write creatively, what drives you?</label>
          <p className="hint">For example: do you follow emotion or reason? Intuition or deliberate planning? Describe how you actually work, not how you think you should.</p>
          <textarea rows={4} value={form.item_2_drivers} onChange={set('item_2_drivers')} placeholder="Your answer..." />
        </div>
        <div className="field">
          <label>3. How do you relate to writing conventions?</label>
          <p className="hint">Do you prefer to work within conventions and refine them, or push against them? Give an example if it helps.</p>
          <textarea rows={4} value={form.item_3_convention} onChange={set('item_3_convention')} placeholder="Your answer..." />
        </div>
        <div className="field">
          <label>4. A writer, artist, or work whose style you genuinely admire — and why</label>
          <p className="hint">What specifically draws you to their style? What do they do that you wish you did?</p>
          <textarea rows={4} value={form.item_4_attraction} onChange={set('item_4_attraction')} placeholder="Your answer..." />
        </div>
        <div className="field">
          <label>5. Elements you actively dislike or avoid in writing</label>
          <p className="hint">Be specific. What writing moves, habits, or qualities make you cringe — in your own work or others'?</p>
          <textarea rows={4} value={form.item_5_rejection} onChange={set('item_5_rejection')} placeholder="Your answer..." />
        </div>
        <div className="field">
          <label>6. What makes a piece of writing feel authentically yours?</label>
          <p className="hint">When you read something you wrote and it feels right — what is it that makes it feel like you?</p>
          <textarea rows={4} value={form.item_6_voice} onChange={set('item_6_voice')} placeholder="Your answer..." />
        </div>
        <div className="field">
          <label>Attention check: what colour is a clear sky on a sunny day?</label>
          <input type="text" value={form.attention_check} onChange={set('attention_check')} placeholder="Your answer..." />
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}
      <button className="btn" onClick={handleSubmit} disabled={submitting}>
        {submitting ? 'Saving...' : 'Continue →'}
      </button>
    </div>
  );
}

function SynthesisScreen({ participantId, onComplete }) {
  const [status, setStatus] = useState('loading');
  const [profileText, setProfileText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function run() {
      try {
        const res = await fetch('/api/synthesize', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ participantId }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setProfileText(data.profileText);
        setStatus('ready');
        await logEvent(participantId, 'profile_synthesized');
      } catch (e) {
        setError(e.message);
        setStatus('error');
      }
    }
    run();
  }, [participantId]);

  if (status === 'loading') {
    return (
      <div className="container">
        <div className="step-indicator">Step 2 of 4 — Building your profile</div>
        <h1>Generating your creative profile…</h1>
        <p>This takes about 15 seconds.</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="container">
        <div className="error-msg">{error}</div>
        <button className="btn" onClick={() => { setStatus('loading'); setError(''); }}>Try again</button>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="step-indicator">Step 2 of 4 — Review your profile</div>
      <h1>Your creative profile</h1>
      <p>We have generated a profile based on your answers. Read it and proceed.</p>
      <div className="card">
        <div className="profile-text">{profileText}</div>
      </div>
      <button className="btn" onClick={() => onComplete(profileText)}>
        Continue →
      </button>
    </div>
  );
}

function VerificationScreen({ participantId, initialProfileText, onComplete }) {
  const LIMIT = 180;
  const MAX_EDITS = 3;
  const [profileText, setProfileText] = useState(initialProfileText);
  const [editsLeft, setEditsLeft] = useState(MAX_EDITS);
  const [secondsLeft, setSecondsLeft] = useState(LIMIT);
  const [locked, setLocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const startedAt = useRef(new Date().toISOString());
  const lastText = useRef(initialProfileText);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) { clearInterval(interval); setLocked(true); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  function handleBlur() {
    if (profileText !== lastText.current && editsLeft > 0) {
      setEditsLeft(e => e - 1);
      lastText.current = profileText;
    }
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const urgent = secondsLeft < 30;

  async function handleSubmit() {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/verify-profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          participantId,
          finalProfileText: profileText,
          verificationStartedAt: startedAt.current,
          verificationEndedAt: new Date().toISOString(),
          editsMade: MAX_EDITS - editsLeft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await logEvent(participantId, 'profile_verified', { editsMade: MAX_EDITS - editsLeft });
      onComplete();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container">
      <div className="step-indicator">Step 2 of 4 — Verify your profile</div>
      <h1>Does this feel accurate?</h1>
      <p>You may correct up to {MAX_EDITS} factual errors. Do not rewrite the whole profile. You have 3 minutes.</p>
      <div className={`timer ${urgent ? 'urgent' : ''}`}>
        ⏱ {mins}:{secs.toString().padStart(2, '0')} remaining
      </div>
      <div className="edit-count">Edits remaining: {editsLeft}</div>
      <div className="card">
        <textarea
          rows={10}
          value={profileText}
          onChange={e => { if (!locked && editsLeft > 0) setProfileText(e.target.value); }}
          onBlur={handleBlur}
          disabled={locked || editsLeft <= 0}
          style={{ opacity: locked || editsLeft <= 0 ? 0.6 : 1 }}
        />
      </div>
      {(locked || editsLeft <= 0) && (
        <div className="success-msg">
          {locked ? 'Time is up — your profile has been locked.' : 'All edits used — your profile has been locked.'}
        </div>
      )}
      {error && <div className="error-msg">{error}</div>}
      <button className="btn" onClick={handleSubmit} disabled={submitting}>
        {submitting ? 'Saving...' : 'Confirm and continue →'}
      </button>
    </div>
  );
}

function WritingScreen({ participantId, sessionNumber, onComplete }) {
  const [phase, setPhase] = useState('loading');
  const [sessionId, setSessionId] = useState('');
  const [scenarioText, setScenarioText] = useState('');
  const [draft, setDraft] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [revision, setRevision] = useState('');
  const [rating, setRating] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function startSession() {
      try {
        const res = await fetch('/api/start-session', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ participantId, sessionNumber }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.error === 'washout') {
            setError(`Come back after ${new Date(data.readyAt).toDateString()} to complete session 2.`);
            setPhase('washout');
            return;
          }
          throw new Error(data.error);
        }
        setSessionId(data.sessionId);
        setScenarioText(data.scenarioText);
        setPhase(data.alreadyCompleted ? 'done' : 'draft');
        if (!data.alreadyCompleted) await logEvent(participantId, `session_${sessionNumber}_started`);
      } catch (e) {
        setError(e.message);
        setPhase('error');
      }
    }
    startSession();
  }, [participantId, sessionNumber]);

  async function submitDraft() {
    if (countWords(draft) < 100) return setError('Please write at least 100 words.');
    setError(''); setBusy(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, draftText: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFeedbackText(data.feedbackText);
      setRevision(draft);
      setPhase('revision');
      await logEvent(participantId, `session_${sessionNumber}_draft_submitted`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitFinal() {
    if (!rating) return setError('Please rate how well this piece reflects your creative voice.');
   if (countWords(revision) < 100) return setError('Please write at least 100 words in your revision.');
    setError(''); setBusy(true);
    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, revisionText: revision, voiceAuthenticityLikert: rating }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await logEvent(participantId, `session_${sessionNumber}_completed`);
      onComplete();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') return <div className="container"><p>Starting your session…</p></div>;
  if (phase === 'error') return <div className="container"><div className="error-msg">{error}</div></div>;
  if (phase === 'washout') return <div className="container"><div className="card"><p>{error}</p></div></div>;
  if (phase === 'done') return <div className="container"><div className="success-msg">You have already completed this session.</div></div>;

  return (
    <div className="container">
      <div className="step-indicator">Session {sessionNumber} of 2 — Writing task</div>
      <div className="card" style={{ background: '#f8f7f4', borderColor: '#e0ddd8' }}>
        <h2>Your scenario</h2>
        <p style={{ margin: 0 }}>{scenarioText}</p>
      </div>

      {phase === 'draft' && (
        <>
          <h1>Write your opening paragraph</h1>
          <p>Aim for around 200 words. Write this yourself — do not use any AI assistance at this stage. The AI feedback comes in the next step.</p>
          <div className="field">
            <textarea rows={10} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Begin your story here..." />
            <div className="word-count">{countWords(draft)} words</div>
          </div>
          {error && <div className="error-msg">{error}</div>}
          <button className="btn" onClick={submitDraft} disabled={busy}>
            {busy ? 'Getting feedback…' : 'Submit draft and get feedback →'}
          </button>
        </>
      )}

      {phase === 'revision' && (
        <>
          <h1>Feedback on your draft</h1>
          <p>Read the feedback, then revise your paragraph below.</p>
          <div className="feedback-box">{feedbackText}</div>
          <h2>Your revision</h2>
          <p style={{ fontSize: '14px', color: '#555' }}>Revise based on the feedback. Try to keep roughly the same length as your draft — you are refining, not rewriting.</p>
          <div className="field">
            <textarea rows={10} value={revision} onChange={e => setRevision(e.target.value)} />
            <div className="word-count">{countWords(revision)} words</div>
          </div>
          <hr className="divider" />
          <h2>How well does this revised piece reflect your creative voice?</h2>
          <p style={{ fontSize: '14px', color: '#555' }}>1 = Not at all · 5 = Very much</p>
          <div className="likert-row">
            {[1,2,3,4,5].map(n => (
              <label key={n} className="likert-option">
                <input type="radio" name="voice_rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                <span>{n}</span>
              </label>
            ))}
          </div>
          {error && <div className="error-msg" style={{ marginTop: '20px' }}>{error}</div>}
          <div style={{ marginTop: '28px' }}>
            <button className="btn" onClick={submitFinal} disabled={busy}>
              {busy ? 'Submitting…' : 'Submit final story →'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ThankYouScreen({ sessionNumber, resumeToken }) {
  if (sessionNumber === 1) {
    const resumeUrl = resumeToken && typeof window !== 'undefined'
      ? `${window.location.origin}/?p=${resumeToken}`
      : '';
    return (
      <div className="container">
        <div className="step-indicator">Session 1 complete</div>
        <h1>Thank you!</h1>
        <div className="card">
          <p>You have completed session 1. Please come back in <strong>at least 7 days</strong> to complete session 2.</p>
          {resumeUrl ? (
            <>
              <p><strong>Save this personal link and use it to return for session 2:</strong></p>
              <p style={{
                wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '14px',
                background: '#f8f7f4', border: '1px solid #e0ddd8', borderRadius: '6px', padding: '12px',
              }}>
                <a href={resumeUrl}>{resumeUrl}</a>
              </p>
              <p style={{ marginBottom: 0, color: '#777', fontSize: '14px' }}>
                Bookmark this link or email it to yourself. It works on any device or browser — it is how we recognise you when you return.
              </p>
            </>
          ) : (
            <p>Use the same link to return. The app will recognise you automatically.</p>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="container">
      <div className="step-indicator">Study complete</div>
      <h1>You are done — thank you!</h1>
      <div className="card">
        <p>You have completed both sessions. Your contributions will help us understand how AI writing assistance affects creative diversity.</p>
        <p style={{ marginBottom: 0 }}>You may now close this window.</p>
      </div>
    </div>
  );
}

export default function Home() {
  const [screen, setScreen] = useState('loading');
  const [participantId, setParticipantId] = useState(null);
  const [profileText, setProfileText] = useState('');
  const [resumeToken, setResumeToken] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        // A personal resume token may ride in the URL (?p=<token>). It lets a
        // participant returning on a new browser/device be re-bound to their
        // original record instead of restarting the study.
        const resumeCode = new URLSearchParams(window.location.search).get('p') || undefined;

        let session = (await supabase.auth.getSession()).data.session;
        if (!session) {
          const { data, error: signInErr } = await supabase.auth.signInAnonymously();
          if (signInErr) throw signInErr;
          session = data.session;
        }
        const res = await fetch('/api/enroll', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ accessToken: session.access_token, resumeCode }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setParticipantId(data.participantId);
        if (data.resumeToken) {
          setResumeToken(data.resumeToken);
          // Stamp the token into the address bar so bookmarking this page (or
          // reopening it) always carries the participant's identity.
          const url = new URL(window.location.href);
          if (url.searchParams.get('p') !== data.resumeToken) {
            url.searchParams.set('p', data.resumeToken);
            window.history.replaceState({}, '', url.toString());
          }
        }
        if (data.resumed) {
          await resumeFlow(data.participantId);
        } else {
          setScreen('consent');
        }
      } catch (e) {
        setError(e.message);
        setScreen('error');
      }
    }
    init();
  }, []);

  async function resumeFlow(pid) {
    const { data: q } = await supabase
      .from('questionnaire_responses')
      .select('id')
      .eq('participant_id', pid)
      .maybeSingle();
    if (!q) return setScreen('consent');

    const { data: profile } = await supabase
      .from('profiles_participant_safe')
      .select('final_profile_text, verification_ended_at')
      .eq('participant_id', pid)
      .maybeSingle();
    if (!profile) return setScreen('synthesis');
    if (!profile.verification_ended_at) {
      setProfileText(profile.final_profile_text || '');
      return setScreen('verification');
    }

    const { data: sessions } = await supabase
      .from('sessions')
      .select('session_number, completed_at')
      .eq('participant_id', pid);

    const s1 = sessions?.find(s => s.session_number === 1);
    const s2 = sessions?.find(s => s.session_number === 2);

    if (!s1 || !s1.completed_at) return setScreen('session1');
    
    if (!s2 || !s2.completed_at) {
      // Check if washout has passed — if so, go to session 2.
      const readyAt = new Date(new Date(s1.completed_at).getTime() + 7 * 86400000);
      if (new Date() >= readyAt) {
        return setScreen('session2');
      }
      return setScreen('between');
    }
    
    return setScreen('done');
  }

  if (screen === 'loading') return <div className="container"><p>Loading…</p></div>;
  if (screen === 'error') return <div className="container"><div className="error-msg">{error}</div></div>;
  if (screen === 'consent') return <ConsentScreen onConsent={() => setScreen('questionnaire')} />;
  if (screen === 'questionnaire') return <QuestionnaireScreen participantId={participantId} onComplete={() => setScreen('synthesis')} />;
  if (screen === 'synthesis') return <SynthesisScreen participantId={participantId} onComplete={text => { setProfileText(text); setScreen('verification'); }} />;
  if (screen === 'verification') return <VerificationScreen participantId={participantId} initialProfileText={profileText} onComplete={() => setScreen('session1')} />;
  if (screen === 'session1') return <WritingScreen participantId={participantId} sessionNumber={1} onComplete={() => setScreen('between')} />;
  if (screen === 'between') return <ThankYouScreen sessionNumber={1} resumeToken={resumeToken} />;
  if (screen === 'session2') return <WritingScreen participantId={participantId} sessionNumber={2} onComplete={() => setScreen('done')} />;
  if (screen === 'done') return <ThankYouScreen sessionNumber={2} />;
  return null;
}