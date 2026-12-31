import { useEffect, useState, type FormEvent } from 'react';
import { BookMarked, ExternalLink, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api, type CourseItem } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [freeFilter, setFreeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CourseItem | null>(null);
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [skillTagsText, setSkillTagsText] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [durationHours, setDurationHours] = useState(8);
  const [isFree, setIsFree] = useState(true);
  const [rating, setRating] = useState(4.5);

  async function loadCourses(
    nextSearch = search,
    nextDifficulty = difficultyFilter,
    nextFree = freeFilter
  ) {
    setLoading(true);
    setError('');
    try {
      const res = await api.listCourses({
        search: nextSearch,
        difficulty: nextDifficulty,
        is_free: nextFree,
      });
      setCourses(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load courses.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCourses();
  }, []);

  function openCreate() {
    setEditing(null);
    setTitle('');
    setProvider('');
    setUrl('');
    setDescription('');
    setSkillTagsText('');
    setDifficulty('beginner');
    setDurationHours(8);
    setIsFree(true);
    setRating(4.5);
    setFormOpen(true);
    setError('');
  }

  function openEdit(course: CourseItem) {
    setEditing(course);
    setTitle(course.title);
    setProvider(course.provider);
    setUrl(course.url);
    setDescription(course.description);
    setSkillTagsText(course.skill_tags.join(', '));
    setDifficulty(course.difficulty);
    setDurationHours(course.duration_hours);
    setIsFree(course.is_free);
    setRating(course.rating);
    setFormOpen(true);
    setError('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const skill_tags = skillTagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (skill_tags.length === 0) {
      setError('Add at least one associated skill tag.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        title: title.trim(),
        provider: provider.trim(),
        url: url.trim(),
        description: description.trim(),
        skill_tags,
        difficulty,
        duration_hours: Math.max(1, Number(durationHours) || 1),
        is_free: isFree,
        rating: Math.min(5, Math.max(0, Number(rating) || 0)),
      };
      if (editing) {
        await api.updateCourse(editing.id, payload);
        setSuccess(`Updated course "${payload.title}".`);
      } else {
        await api.createCourse(payload);
        setSuccess(`Created course "${payload.title}".`);
      }
      setFormOpen(false);
      await loadCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(course: CourseItem) {
    if (!window.confirm(`Delete course "${course.title}"?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.deleteCourse(course.id);
      setSuccess(`Deleted "${course.title}".`);
      await loadCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete course.');
    }
  }

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    await loadCourses();
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / COURSES</div>
          <h1>Course management</h1>
          <p>Curate learning courses and map them to skill tags for gap-ranked recommendations.</p>
        </div>
        <button type="button" className="btn btn-amber" onClick={openCreate}>
          <Plus size={16} /> Add course
        </button>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {formOpen && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <h3>{editing ? `Edit: ${editing.title}` : 'Create course'}</h3>
            <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <label className="admin-field">
                Course title
                <input className="admin-input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} />
              </label>
              <label className="admin-field">
                Provider
                <input className="admin-input" value={provider} onChange={(e) => setProvider(e.target.value)} required minLength={2} placeholder="e.g. Coursera, freeCodeCamp" />
              </label>
              <label className="admin-field">
                Course URL
                <input className="admin-input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://..." />
              </label>
            </div>
            <label className="admin-field">
              Description
              <textarea className="admin-input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} />
            </label>
            <label className="admin-field">
              Skill tags (comma-separated)
              <input className="admin-input" value={skillTagsText} onChange={(e) => setSkillTagsText(e.target.value)} required placeholder="Python, FastAPI, REST APIs" />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
              <label className="admin-field">
                Difficulty
                <select className="admin-input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <label className="admin-field">
                Duration (hours)
                <input className="admin-input" type="number" min={1} max={500} value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} required />
              </label>
              <label className="admin-field">
                Rating (0–5)
                <input className="admin-input" type="number" step="0.1" min={0} max={5} value={rating} onChange={(e) => setRating(Number(e.target.value))} required />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', paddingBottom: '9px', cursor: 'pointer' }}>
                <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                Free course
              </label>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn btn-amber" disabled={saving}>
                {saving ? 'Saving...' : 'Save course'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="panel">
        <form
          onSubmit={handleSearchSubmit}
          style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              border: '1px solid var(--line)',
              borderRadius: '6px',
              padding: '0 10px',
              flex: 1,
              minWidth: '200px',
            }}
          >
            <Search size={15} color="#8b887e" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, provider, or skill..."
              style={{ border: 0, outline: 'none', padding: '9px 0', width: '100%', background: 'transparent' }}
            />
          </label>
          <select
            className="admin-input"
            style={{ width: 'auto' }}
            value={difficultyFilter}
            onChange={(e) => {
              const val = e.target.value;
              setDifficultyFilter(val);
              void loadCourses(search, val, freeFilter);
            }}
          >
            <option value="">All difficulties</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <select
            className="admin-input"
            style={{ width: 'auto' }}
            value={freeFilter}
            onChange={(e) => {
              const val = e.target.value;
              setFreeFilter(val);
              void loadCourses(search, difficultyFilter, val);
            }}
          >
            <option value="">Free &amp; paid</option>
            <option value="true">Free only</option>
            <option value="false">Paid only</option>
          </select>
          <button type="submit" className="btn btn-dark btn-small">
            Search
          </button>
        </form>

        {loading ? (
          <LoadingPanel text="Loading courses..." />
        ) : courses.length === 0 ? (
          <EmptyPanel
            icon={<BookMarked size={22} />}
            title="No courses found"
            description="Adjust your filters or add a new course to the catalog."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>COURSE</th>
                  <th style={{ padding: '10px 8px' }}>SKILLS</th>
                  <th style={{ padding: '10px 8px' }}>LEVEL</th>
                  <th style={{ padding: '10px 8px' }}>META</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <b>{course.title}</b>
                      <br />
                      <small style={{ color: '#77776f' }}>
                        {course.provider}{' '}
                        <a
                          href={course.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--amber-dark)', display: 'inline-flex', alignItems: 'center', gap: '2px' }}
                        >
                          link <ExternalLink size={10} />
                        </a>
                      </small>
                    </td>
                    <td style={{ padding: '11px 8px', maxWidth: '240px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {course.skill_tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="admin-chip">{tag}</span>
                        ))}
                        {course.skill_tags.length > 4 && (
                          <span className="admin-chip">+{course.skill_tags.length - 4}</span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill next">{course.difficulty}</span>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#55564f', whiteSpace: 'nowrap' }}>
                      {course.duration_hours}h · ★ {course.rating.toFixed(1)} · {course.is_free ? 'Free' : 'Paid'}
                    </td>
                    <td style={{ padding: '11px 8px', display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => openEdit(course)}
                        aria-label={`Edit ${course.title}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(course)}
                        aria-label={`Delete ${course.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
