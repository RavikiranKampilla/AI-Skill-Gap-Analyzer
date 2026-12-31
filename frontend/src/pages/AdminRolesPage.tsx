import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BriefcaseBusiness, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api, type JobRole, type RoleSkillRequirement } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

const ROLE_CATEGORIES = [
  'Software Engineering',
  'Backend Development',
  'Frontend Development',
  'Full-Stack Development',
  'Data Science',
  'AI & Machine Learning',
  'Cloud & DevOps',
];

const PROFICIENCY_LEVELS: Array<RoleSkillRequirement['proficiency_level']> = [
  'beginner',
  'intermediate',
  'advanced',
  'expert',
];

function emptySkillRow(defaultLevel: RoleSkillRequirement['proficiency_level'], defaultWeight: number): RoleSkillRequirement {
  return { skill_name: '', proficiency_level: defaultLevel, importance_weight: defaultWeight };
}

export default function AdminRolesPage() {
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [editing, setEditing] = useState<JobRole | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Backend Development');
  const [experienceLevel, setExperienceLevel] = useState<'entry' | 'mid' | 'senior'>('entry');
  const [description, setDescription] = useState('');
  const [requiredRows, setRequiredRows] = useState<RoleSkillRequirement[]>([
    emptySkillRow('intermediate', 4),
  ]);
  const [preferredRows, setPreferredRows] = useState<RoleSkillRequirement[]>([]);

  async function loadRoles() {
    setLoading(true);
    setError('');
    try {
      const res = await api.listJobRoles({ pageSize: 100 });
      setRoles(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job roles.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRoles();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roles.filter((role) => {
      const matchesCat = !categoryFilter || role.category === categoryFilter;
      const matchesQ =
        !q ||
        role.name.toLowerCase().includes(q) ||
        role.category.toLowerCase().includes(q) ||
        role.required_skills.some((s) => s.skill_name.toLowerCase().includes(q)) ||
        role.preferred_skills.some((s) => s.skill_name.toLowerCase().includes(q));
      return matchesCat && matchesQ;
    });
  }, [roles, search, categoryFilter]);

  function openCreate() {
    setEditing(null);
    setName('');
    setCategory('Backend Development');
    setExperienceLevel('entry');
    setDescription('');
    setRequiredRows([emptySkillRow('intermediate', 4)]);
    setPreferredRows([]);
    setFormOpen(true);
    setError('');
  }

  function openEdit(role: JobRole) {
    setEditing(role);
    setName(role.name);
    setCategory(role.category);
    setExperienceLevel(role.experience_level);
    setDescription(role.description);
    setRequiredRows(
      role.required_skills.length > 0
        ? role.required_skills.map((s) => ({
            skill_name: s.skill_name,
            proficiency_level: s.proficiency_level,
            importance_weight: s.importance_weight,
          }))
        : [emptySkillRow('intermediate', 4)]
    );
    setPreferredRows(
      role.preferred_skills.map((s) => ({
        skill_name: s.skill_name,
        proficiency_level: s.proficiency_level,
        importance_weight: s.importance_weight,
      }))
    );
    setFormOpen(true);
    setError('');
  }

  function updateRow(
    list: 'required' | 'preferred',
    idx: number,
    patch: Partial<RoleSkillRequirement>
  ) {
    const setter = list === 'required' ? setRequiredRows : setPreferredRows;
    setter((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function removeRow(list: 'required' | 'preferred', idx: number) {
    const setter = list === 'required' ? setRequiredRows : setPreferredRows;
    setter((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const required_skills = requiredRows
      .filter((r) => r.skill_name.trim())
      .map((r) => ({
        skill_name: r.skill_name.trim(),
        proficiency_level: r.proficiency_level,
        importance_weight: Math.min(5, Math.max(1, Number(r.importance_weight) || 3)),
      }));
    const preferred_skills = preferredRows
      .filter((r) => r.skill_name.trim())
      .map((r) => ({
        skill_name: r.skill_name.trim(),
        proficiency_level: r.proficiency_level,
        importance_weight: Math.min(5, Math.max(1, Number(r.importance_weight) || 2)),
      }));

    if (required_skills.length === 0) {
      setError('Add at least one required skill with a skill name.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: name.trim(),
        category,
        experience_level: experienceLevel,
        description: description.trim(),
        required_skills,
        preferred_skills,
      };
      if (editing) {
        await api.updateJobRole(editing.id, payload);
        setSuccess('Job role updated.');
      } else {
        await api.createJobRole(payload);
        setSuccess('Job role created.');
      }
      setFormOpen(false);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save job role.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(role: JobRole) {
    if (!window.confirm(`Delete job role "${role.name}"?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.deleteJobRole(role.id);
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
      setSuccess(`Deleted "${role.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete job role.');
    }
  }

  function renderSkillRows(list: 'required' | 'preferred', rows: RoleSkillRequirement[]) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {rows.length === 0 && (
          <p className="muted" style={{ margin: 0 }}>
            No {list} skills added yet.
          </p>
        )}
        {rows.map((row, idx) => (
          <div
            key={idx}
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(140px, 2fr) minmax(115px, 1fr) 82px auto',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <input
              className="admin-input"
              placeholder="Skill name (e.g. FastAPI)"
              value={row.skill_name}
              onChange={(e) => updateRow(list, idx, { skill_name: e.target.value })}
            />
            <select
              className="admin-input"
              value={row.proficiency_level}
              onChange={(e) =>
                updateRow(list, idx, {
                  proficiency_level: e.target.value as RoleSkillRequirement['proficiency_level'],
                })
              }
            >
              {PROFICIENCY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <select
              className="admin-input"
              value={row.importance_weight}
              onChange={(e) =>
                updateRow(list, idx, { importance_weight: Number(e.target.value) })
              }
              aria-label="Importance weight"
            >
              {[1, 2, 3, 4, 5].map((w) => (
                <option key={w} value={w}>
                  Wt {w}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => removeRow(list, idx)}
              aria-label={`Remove ${list} skill`}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / JOB ROLES</div>
          <h1>Job role management</h1>
          <p>Create, edit, and delete career roles along with required/preferred skills, proficiency levels, and weights.</p>
        </div>
        <button type="button" className="btn btn-amber" onClick={openCreate}>
          <Plus size={16} /> Add job role
        </button>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {formOpen && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <h3>{editing ? `Edit: ${editing.name}` : 'Create job role'}</h3>
            <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <label className="admin-field">
                Role name
                <input className="admin-input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </label>
              <label className="admin-field">
                Category
                <select className="admin-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {ROLE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="admin-field">
                Experience level
                <select
                  className="admin-input"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value as 'entry' | 'mid' | 'senior')}
                >
                  <option value="entry">Entry</option>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                </select>
              </label>
            </div>
            <label className="admin-field">
              Description
              <textarea
                className="admin-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                minLength={10}
              />
            </label>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span className="eyebrow">REQUIRED SKILLS</span>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setRequiredRows((prev) => [...prev, emptySkillRow('intermediate', 4)])}
                >
                  <Plus size={13} /> Add required
                </button>
              </div>
              {renderSkillRows('required', requiredRows)}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span className="eyebrow">PREFERRED SKILLS</span>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setPreferredRows((prev) => [...prev, emptySkillRow('beginner', 2)])}
                >
                  <Plus size={13} /> Add preferred
                </button>
              </div>
              {renderSkillRows('preferred', preferredRows)}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn btn-amber" disabled={saving}>
                {saving ? 'Saving...' : 'Save role'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="panel">
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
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
              placeholder="Search roles or skills..."
              style={{ border: 0, outline: 'none', padding: '9px 0', width: '100%', background: 'transparent' }}
            />
          </label>
          <select
            className="admin-input"
            style={{ width: 'auto' }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All categories</option>
            {ROLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingPanel text="Loading job roles..." />
        ) : filtered.length === 0 ? (
          <EmptyPanel
            icon={<BriefcaseBusiness size={22} />}
            title="No roles found"
            description="Try clearing your filters or create a new job role."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>ROLE</th>
                  <th style={{ padding: '10px 8px' }}>CATEGORY</th>
                  <th style={{ padding: '10px 8px' }}>LEVEL</th>
                  <th style={{ padding: '10px 8px' }}>SKILLS</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((role) => (
                  <tr key={role.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <b>{role.name}</b>
                      <br />
                      <small style={{ color: '#77776f' }}>{role.slug}</small>
                    </td>
                    <td style={{ padding: '11px 8px' }}>{role.category}</td>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill next">{role.experience_level}</span>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#55564f' }}>
                      {role.required_skills.length} req · {role.preferred_skills.length} pref
                    </td>
                    <td style={{ padding: '11px 8px', display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => openEdit(role)}
                        aria-label="Edit role"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(role)}
                        aria-label="Delete role"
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
