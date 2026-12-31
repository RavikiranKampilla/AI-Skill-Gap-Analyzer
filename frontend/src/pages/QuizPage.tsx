import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Clock3 } from 'lucide-react';
import {
  api,
  type AssessmentAttempt,
  type AssessmentDetail,
  type AssessmentSummary,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function QuizPage() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [activeTest, setActiveTest] = useState<AssessmentDetail | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<AssessmentAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [aRes, attRes] = await Promise.all([
        api.listAssessments(),
        api.getMyAttempts(),
      ]);
      setAssessments(aRes.data);
      setAttempts(attRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function startAssessment(id: string) {
    setError('');
    setSuccess('');
    setResult(null);
    try {
      const res = await api.getAssessment(id);
      setActiveTest(res.data);
      setAnswers(new Array(res.data.questions.length).fill(-1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start assessment.');
    }
  }

  async function submitTest() {
    if (!activeTest) return;
    if (answers.some((a) => a < 0)) {
      setError('Please answer every question before submitting.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitAssessment(activeTest.id, answers);
      setResult(res.data);
      setSuccess(`Assessment graded: ${res.data.score_percentage}% (${res.data.assessed_level}).`);
      const attRes = await api.getMyAttempts();
      setAttempts(attRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingPanel text="Loading skill assessments..." />;

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / SKILL ASSESSMENT</div>
          <h1>Skill assessment tests</h1>
          <p>Validate your proficiency with server-graded technical quizzes and per-skill feedback.</p>
        </div>
        {activeTest && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setActiveTest(null);
              setResult(null);
            }}
          >
            <ArrowLeft size={15} /> Back to catalog
          </button>
        )}
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {!activeTest ? (
        <>
          {assessments.length === 0 ? (
            <EmptyPanel
              icon={<ClipboardCheck size={24} />}
              title="No assessments available"
              description="Seeded skill assessments will appear here once configured on the backend."
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '15px', marginBottom: '20px' }}>
              {assessments.map((test) => (
                <article className="panel" key={test.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="status-pill next">{test.difficulty}</span>
                    <span style={{ fontSize: '11px', color: '#77776f', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock3 size={12} /> {test.duration_minutes} min · {test.question_count} Qs
                    </span>
                  </div>
                  <h3 style={{ margin: 0 }}>{test.title}</h3>
                  <p className="muted" style={{ margin: 0 }}>{test.description}</p>
                  <button
                    type="button"
                    className="btn btn-amber btn-small"
                    style={{ marginTop: 'auto' }}
                    onClick={() => void startAssessment(test.id)}
                  >
                    Start assessment
                  </button>
                </article>
              ))}
            </div>
          )}

          {attempts.length > 0 && (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">HISTORY</div>
                  <h3>Your previous attempts ({attempts.length})</h3>
                </div>
              </div>
              {attempts.map((att) => (
                <div className="analysis-row" key={att.id}>
                  <div>
                    <b>{att.assessment_title}</b>
                    <small>
                      {new Date(att.submitted_at).toLocaleString()} · {att.correct_count}/{att.total_questions} correct · {att.assessed_level}
                    </small>
                  </div>
                  <strong>{att.score_percentage}%</strong>
                </div>
              ))}
            </section>
          )}
        </>
      ) : result ? (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">GRADED RESULT</div>
              <h3>{result.assessment_title}</h3>
            </div>
            <span className="status-pill progress">
              <CheckCircle2 size={13} style={{ marginRight: '4px' }} />
              {result.score_percentage}% · {result.assessed_level}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            {Object.entries(result.skill_scores).map(([skill, score]) => (
              <span key={skill} className={`status-pill ${score >= 70 ? 'progress' : 'missing'}`}>
                {skill}: {score}%
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {result.feedback.map((item) => (
              <div key={item.index} style={{ border: '1px solid var(--line)', borderRadius: '7px', padding: '12px', background: item.is_correct ? '#eef3e8' : '#f8ecea' }}>
                <b style={{ fontSize: '12px' }}>Q{item.index + 1} ({item.skill_name}) — {item.is_correct ? 'Correct' : 'Incorrect'}</b>
                <p style={{ fontSize: '12px', margin: '4px 0 0' }}>{item.explanation}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">{activeTest.difficulty.toUpperCase()} · {activeTest.duration_minutes} MIN</div>
              <h3>{activeTest.title}</h3>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {activeTest.questions.map((q) => (
              <div key={q.index} style={{ borderTop: '1px solid #f0ede6', paddingTop: '14px' }}>
                <p style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 8px' }}>
                  {q.index + 1}. {q.question} <span className="status-pill next" style={{ marginLeft: '6px' }}>{q.skill_name}</span>
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={optIdx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 12px',
                        borderRadius: '6px',
                        border: answers[q.index] === optIdx ? '1px solid var(--amber)' : '1px solid var(--line)',
                        background: answers[q.index] === optIdx ? '#faf3e4' : '#fff',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="radio"
                        name={`q-${q.index}`}
                        checked={answers[q.index] === optIdx}
                        onChange={() => setAnswers((prev) => prev.map((v, i) => (i === q.index ? optIdx : v)))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '20px' }}>
            <button type="button" className="btn btn-amber" onClick={() => void submitTest()} disabled={submitting}>
              {submitting ? 'Grading...' : 'Submit answers'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
