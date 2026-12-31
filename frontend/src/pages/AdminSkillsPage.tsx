import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Tags, Trash2, X } from 'lucide-react';
import { api, type CategoryCount, type SkillRecord } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

const SKILL_CATEGORIES = [
  'Programming Languages',
  'Frameworks',
  'Databases',
  'Cloud',
  'DevOps',
  'Tools',
  'Architecture & APIs',
  'Testing & Quality',
  'Security',
  'Data Science',
  'AI & Machine Learning',
  'Core CS & Soft Skills',
];

export default function AdminSkillsPage() {
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SkillRecord | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(SKILL_CATEGORIES[0]);
  const [aliasesText, setAliasesText] = useState('');
  const [description, setDescription] = useState('');

  async function loadSkills(nextSearch = search, nextCategory = categoryFilter) {
    setLoading(true);
    setError('');
    try {
      const [skillsRes, catRes] = await Promise.all([
        api.listSkills(nextSearch, nextCategory),
        api.listSkillCategories(),
      ]);
      setSkills(skillsRes.data);
      setCategories(catRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load skills.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSkills();
  }, []);

  function openCreate() {
    setEditing(null);
    setName('');
    setCategory(categoryFilter || SKILL_CATEGORIES[0]);
    setAliasesText('');
    setDescription('');
    setFormOpen(true);
    setError('');
  }

  function openEdit(skill: SkillRecord) {
    setEditing(skill);
    setName(skill.name);
    setCategory(skill.category);
    setAliasesText((skill.aliases || []).join(', '));
    setDescription(skill.description || '');
    setFormOpen(true);
    setError('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const aliases = aliasesText
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: name.trim(),
        category,
        aliases,
        description: description.trim() || null,
      };
      if (editing) {
        await api.updateSkill(editing.id, payload);
        setSuccess(`Updated skill "${payload.name}".`);
      } else {
        await api.createSkill(payload);
        setSuccess(`Created skill "${payload.name}".`);
      }
      setFormOpen(false);
      await loadSkills();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save skill.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(skill: SkillRecord) {
    if (!window.confirm(`Delete skill "${skill.name}"?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.deleteSkill(skill.id);
      setSuccess(`Deleted "${skill.name}".`);
      await loadSkills();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete skill.');
    }
  }

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    await loadSkills();
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / SKILLS &amp; CATEGORIES</div>
          <h1>Skill &amp; category management</h1>
          <p>Manage normalized skills, extraction aliases, and taxonomy categories used by the NLP engine.</p>
        </div>
        <button type="button" className="btn btn-amber" onClick={openCreate}>
          <Plus size={16} /> Add skill
        </button>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {categories.length > 0 && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading" style={{ marginBottom: '10px' }}>
            <div>
              <div className="eyebrow">CATEGORY BREAKDOWN</div>
              <h3>{categories.length} active categories</h3>
            </div>
            {categoryFilter && (
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => {
                  setCategoryFilter('');
                  void loadSkills(search, '');
                }}
              >
                Clear category
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {categories.map((cat) => {
              const active = categoryFilter === cat.category;
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => {
                    const next = active ? '' : cat.category;
                    setCategoryFilter(next);
                    void loadSkills(search, next);
                  }}
                  className="admin-chip"
                  style={{
                    cursor: 'pointer',
                    background: active ? 'var(--ink)' : '#f3efe4',
                    color: active ? '#f8f6ef' : '#4a483e',
                    borderColor: active ? 'var(--ink)' : '#e5e0d3',
                  }}
                >
                  {cat.category} · {cat.count}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {formOpen && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <h3>{editing ? `Edit: ${editing.name}` : 'Create skill'}</h3>
            <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <label className="admin-field">
                Skill name
                <input
                  className="admin-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. FastAPI"
                />
              </label>
              <label className="admin-field">
                Category
                <select
                  className="admin-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="admin-field">
              Aliases (comma-separated)
              <input
                className="admin-input"
                value={aliasesText}
                onChange={(e) => setAliasesText(e.target.value)}
                placeholder="e.g. k8s, Kubernetes Engine"
              />
            </label>
            <label className="admin-field">
              Description (optional)
              <textarea
                className="admin-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief context for this skill..."
              />
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn btn-amber" disabled={saving}>
                {saving ? 'Saving...' : 'Save skill'}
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
              placeholder="Search skills or aliases..."
              style={{ border: 0, outline: 'none', padding: '9px 0', width: '100%', background: 'transparent' }}
            />
          </label>
          <select
            className="admin-input"
            style={{ width: 'auto' }}
            value={categoryFilter}
            onChange={(e) => {
              const val = e.target.value;
              setCategoryFilter(val);
              void loadSkills(search, val);
            }}
          >
            <option value="">All categories</option>
            {SKILL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-dark btn-small">
            Search
          </button>
        </form>

        {loading ? (
          <LoadingPanel text="Loading skills catalog..." />
        ) : skills.length === 0 ? (
          <EmptyPanel
            icon={<Tags size={22} />}
            title="No skills found"
            description="Try clearing your filters or create a new skill."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>SKILL</th>
                  <th style={{ padding: '10px 8px' }}>CATEGORY</th>
                  <th style={{ padding: '10px 8px' }}>ALIASES</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {skills.map((skill) => (
                  <tr key={skill.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <b>{skill.name}</b>
                      <br />
                      <small style={{ color: '#77776f' }}>{skill.normalized_name}</small>
                    </td>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill next">{skill.category}</span>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#55564f', maxWidth: '280px' }}>
                      {skill.aliases && skill.aliases.length > 0 ? skill.aliases.join(', ') : '—'}
                    </td>
                    <td style={{ padding: '11px 8px', display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => openEdit(skill)}
                        aria-label={`Edit ${skill.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(skill)}
                        aria-label={`Delete ${skill.name}`}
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
