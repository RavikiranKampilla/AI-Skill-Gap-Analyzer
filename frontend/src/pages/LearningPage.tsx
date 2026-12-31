import { useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Route,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  api,
  type CourseItem,
  type HistoryEntry,
  type LearningRoadmap,
  type RecommendationResponse,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';
import ProgressBar from '../components/ProgressBar';

export default function LearningPage() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState('');
  const [recommendations, setRecommendations] = useState<RecommendationResponse | null>(null);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [courseMode, setCourseMode] = useState<'recommended' | 'all'>('all');
  const [durationWeeks, setDurationWeeks] = useState(6);
  const [hoursPerWeek, setHoursPerWeek] = useState(8);

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<'rec' | 'roadmap' | 'courses' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [histRes, rmRes, courseRes] = await Promise.all([
          api.getHistory(1, 25),
          api.listRoadmaps(),
          api.listCourses(),
        ]);
        if (!active) return;
        setHistory(histRes.data);
        setRoadmaps(rmRes.data);
        if (histRes.data.length > 0) {
          const firstId = histRes.data[0].analysis_id;
          setSelectedAnalysisId(firstId);
          setCourseMode('recommended');
          const recCourseRes = await api.getRecommendedCourses(firstId);
          if (active) setCourses(recCourseRes.data);
        } else {
          setCourses(courseRes.data);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load learning data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleGenerateRecs() {
    if (!selectedAnalysisId) return;
    setWorking('rec');
    setError('');
    setSuccess('');
    try {
      const res = await api.generateRecommendations(selectedAnalysisId);
      setRecommendations(res.data);
      setSuccess(
        res.data.source === 'gemini'
          ? 'Generated AI recommendations using Gemini.'
          : 'Generated fallback recommendations (Gemini unavailable).'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate recommendations.');
    } finally {
      setWorking(null);
    }
  }

  async function handleGenerateRoadmap() {
    if (!selectedAnalysisId) return;
    setWorking('roadmap');
    setError('');
    setSuccess('');
    try {
      const res = await api.generateRoadmap(selectedAnalysisId, durationWeeks, hoursPerWeek);
      setRoadmaps((prev) => [res.data, ...prev]);
      setSuccess('Personalized learning roadmap created.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate roadmap.');
    } finally {
      setWorking(null);
    }
  }

  async function switchCourses(mode: 'recommended' | 'all') {
    setCourseMode(mode);
    setWorking('courses');
    setError('');
    try {
      if (mode === 'recommended' && selectedAnalysisId) {
        const res = await api.getRecommendedCourses(selectedAnalysisId);
        setCourses(res.data);
      } else {
        const res = await api.listCourses();
        setCourses(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses.');
    } finally {
      setWorking(null);
    }
  }

  async function toggleMilestone(roadmapId: string, week: number, completed: boolean) {
    setError('');
    try {
      const res = await api.updateMilestone(roadmapId, week, completed);
      setRoadmaps((prev) => prev.map((rm) => (rm.id === roadmapId ? res.data : rm)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update milestone.');
    }
  }

  async function handleDeleteRoadmap(roadmapId: string) {
    setError('');
    try {
      await api.deleteRoadmap(roadmapId);
      setRoadmaps((prev) => prev.filter((rm) => rm.id !== roadmapId));
      setSuccess('Roadmap deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete roadmap.');
    }
  }

  if (loading) return <LoadingPanel text="Loading recommendations, roadmaps, and courses..." />;

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / LEARNING</div>
          <h1>AI recommendations &amp; learning</h1>
          <p>Personalized Gemini guidance, week-by-week roadmaps, and gap-matched courses.</p>
        </div>
        <Link to="/app/progress" className="btn btn-outline">
          Track progress
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {history.length === 0 ? (
        <div style={{ marginBottom: '18px' }}>
          <EmptyPanel
            icon={<Sparkles size={24} />}
            title="Run a skill gap analysis first"
            description="Personalized AI recommendations, learning roadmaps, and gap-ranked courses are grounded in your saved analyses."
            action={<Link to="/app/analysis" className="btn btn-amber">Go to skill gap analysis</Link>}
          />
        </div>
      ) : (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Based on analysis
              <select
                value={selectedAnalysisId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedAnalysisId(nextId);
                  setRecommendations(null);
                  if (courseMode === 'recommended' && nextId) {
                    setWorking('courses');
                    void api
                      .getRecommendedCourses(nextId)
                      .then((res) => setCourses(res.data))
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : 'Failed to load courses.')
                      )
                      .finally(() => setWorking(null));
                  }
                }}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              >
                {history.map((h) => (
                  <option key={h.id} value={h.analysis_id}>
                    {h.job_role_name} ({h.readiness_score}% ready)
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Roadmap duration (weeks)
              <input
                type="number"
                min={2}
                max={24}
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(Number(e.target.value))}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Hours per week
              <input
                type="number"
                min={2}
                max={40}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              />
            </label>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-amber" disabled={working !== null} onClick={() => void handleGenerateRecs()}>
              <Sparkles size={15} /> {working === 'rec' ? 'Generating...' : 'Generate AI recommendations'}
            </button>
            <button type="button" className="btn btn-dark" disabled={working !== null} onClick={() => void handleGenerateRoadmap()}>
              <Route size={15} /> {working === 'roadmap' ? 'Building roadmap...' : 'Generate learning roadmap'}
            </button>
          </div>
        </section>
      )}

      {recommendations && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">AI MENTOR GUIDANCE</div>
              <h3>Recommendations for {recommendations.job_role_name}</h3>
            </div>
            <span className={`status-pill ${recommendations.source === 'gemini' ? 'progress' : 'next'}`}>
              Source: {recommendations.source}
            </span>
          </div>
          <p className="muted" style={{ marginBottom: '14px' }}>{recommendations.summary}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {recommendations.recommendations.map((rec, i) => (
              <article key={`${rec.skill_name}-${i}`} style={{ border: '1px solid var(--line)', borderRadius: '8px', padding: '14px', background: '#faf8f2' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <b style={{ fontSize: '13px' }}>{rec.skill_name}</b>
                  <span className={`status-pill ${rec.priority === 'high' ? 'missing' : rec.priority === 'medium' ? 'improve' : 'next'}`}>
                    {rec.priority}
                  </span>
                </div>
                <p style={{ fontSize: '11px', color: '#77776f', margin: '0 0 6px' }}>{rec.category} · ~{rec.estimated_hours} hrs</p>
                <p style={{ fontSize: '12px', lineHeight: 1.55, margin: '0 0 6px' }}>{rec.action_summary}</p>
                <p style={{ fontSize: '11px', color: '#55564f', margin: 0 }}><b>Project:</b> {rec.practice_project}</p>
              </article>
            ))}
          </div>
          {recommendations.interview_focus_areas.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              <div className="eyebrow" style={{ marginBottom: '6px' }}>INTERVIEW FOCUS AREAS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {recommendations.interview_focus_areas.map((area) => (
                  <span key={area} className="admin-chip">{area}</span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="panel" style={{ marginBottom: '18px' }}>
        <div className="panel-heading">
          <div>
            <div className="eyebrow">PERSONALIZED ROADMAPS</div>
            <h3>Saved learning plans ({roadmaps.length})</h3>
          </div>
        </div>
        {roadmaps.length === 0 ? (
          <p className="muted">No roadmaps saved yet. Generate one from any completed analysis above.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {roadmaps.map((rm) => (
              <article key={rm.id} style={{ border: '1px solid var(--line)', borderRadius: '8px', padding: '16px', background: '#faf8f2' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <div>
                    <b>{rm.job_role_name}</b>
                    <div style={{ fontSize: '11px', color: '#77776f' }}>
                      {rm.duration_weeks} weeks · {rm.hours_per_week} hrs/week · source: {rm.source}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="status-pill progress">{rm.completion_percentage}% done</span>
                    <button type="button" className="btn btn-outline btn-small" onClick={() => void handleDeleteRoadmap(rm.id)} aria-label="Delete roadmap">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <ProgressBar value={rm.completion_percentage} />
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {rm.milestones.map((m) => (
                    <label key={m.week} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={m.completed}
                        onChange={(e) => void toggleMilestone(rm.id, m.week, e.target.checked)}
                        style={{ marginTop: '2px' }}
                      />
                      <span>
                        <b>{m.title}</b> — {m.deliverable} <span style={{ color: '#77776f' }}>({m.focus_skills.join(', ')})</span>
                      </span>
                    </label>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">COURSE CATALOG</div>
            <h3>{courseMode === 'recommended' ? 'Recommended for your gaps' : 'All courses'}</h3>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={`btn btn-small ${courseMode === 'recommended' ? 'btn-amber' : 'btn-outline'}`}
              disabled={!selectedAnalysisId}
              onClick={() => void switchCourses('recommended')}
            >
              Matched to gaps
            </button>
            <button
              type="button"
              className={`btn btn-small ${courseMode === 'all' ? 'btn-amber' : 'btn-outline'}`}
              onClick={() => void switchCourses('all')}
            >
              All courses
            </button>
          </div>
        </div>
        {courses.length === 0 ? (
          <p className="muted">
            {courseMode === 'recommended'
              ? 'No courses directly matched your identified skill gaps. Switch to All courses to browse the full catalog.'
              : 'No courses available.'}
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
            {courses.map((course) => (
              <article key={course.id} style={{ border: '1px solid var(--line)', borderRadius: '8px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="status-pill next">{course.difficulty}</span>
                  <span style={{ fontSize: '11px', color: '#77776f' }}>{course.duration_hours} hrs · ★ {course.rating}</span>
                </div>
                <b style={{ fontSize: '13px' }}>{course.title}</b>
                <small style={{ color: '#8b887e' }}>{course.provider}</small>
                <p style={{ fontSize: '12px', color: '#55564f', lineHeight: 1.5, margin: 0 }}>{course.description}</p>
                {course.recommendation_reason && (
                  <p
                    style={{
                      fontSize: '11px',
                      color: '#3f5f28',
                      background: '#eef3e8',
                      border: '1px solid #cbd9bc',
                      borderRadius: '6px',
                      padding: '7px 9px',
                      margin: 0,
                      lineHeight: 1.45,
                    }}
                  >
                    <b>Why recommended:</b> {course.recommendation_reason}
                  </p>
                )}
                {course.matched_gap_skills.length > 0 && (
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    {course.matched_gap_skills.map((tag) => (
                      <span key={tag} className="status-pill progress">Gap: {tag}</span>
                    ))}
                  </div>
                )}
                <a href={course.url} target="_blank" rel="noreferrer" className="btn btn-outline btn-small" style={{ marginTop: 'auto' }}>
                  <BookOpen size={13} /> Open course <ExternalLink size={12} />
                </a>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
