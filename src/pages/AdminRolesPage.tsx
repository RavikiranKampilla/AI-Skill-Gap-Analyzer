
import { useMemo, useState } from 'react';
import {
  BriefcaseBusiness,
  Search,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Users,
  X,
  Check,
  ChevronDown,
  Layers3,
  Clock3,
} from 'lucide-react';

type Role = {
  id: number;
  title: string;
  category: string;
  level: string;
  skills: string[];
  users: number;
  status: 'Published' | 'Draft';
  updated: string;
};

const initialRoles: Role[] = [
  {
    id: 1,
    title: 'Data Analyst',
    category: 'Data & Analytics',
    level: 'Entry level',
    skills: ['SQL', 'Excel', 'Power BI', 'Python'],
    users: 86,
    status: 'Published',
    updated: 'Dec 24, 2026',
  },
  {
    id: 2,
    title: 'Frontend Developer',
    category: 'Software Development',
    level: 'Entry level',
    skills: ['React', 'JavaScript', 'HTML', 'CSS'],
    users: 64,
    status: 'Published',
    updated: 'Dec 22, 2026',
  },
  {
    id: 3,
    title: 'Backend Developer',
    category: 'Software Development',
    level: 'Intermediate',
    skills: ['Java', 'Spring Boot', 'SQL', 'REST API'],
    users: 42,
    status: 'Published',
    updated: 'Dec 20, 2026',
  },
  {
    id: 4,
    title: 'DevOps Engineer',
    category: 'Cloud & Infrastructure',
    level: 'Entry level',
    skills: ['Linux', 'Docker', 'AWS', 'Git'],
    users: 31,
    status: 'Published',
    updated: 'Dec 18, 2026',
  },
  {
    id: 5,
    title: 'UI/UX Designer',
    category: 'Design',
    level: 'Entry level',
    skills: ['Figma', 'Wireframing', 'Prototyping'],
    users: 19,
    status: 'Draft',
    updated: 'Dec 16, 2026',
  },
  {
    id: 6,
    title: 'Data Engineer',
    category: 'Data & Analytics',
    level: 'Intermediate',
    skills: ['Python', 'Spark', 'SQL', 'AWS'],
    users: 27,
    status: 'Published',
    updated: 'Dec 14, 2026',
  },
];

const emptyForm = {
  title: '',
  category: 'Software Development',
  level: 'Entry level',
  skills: '',
  status: 'Published' as 'Published' | 'Draft',
};

export default function AdminRolesPage() {
  const [roles, setRoles] = useState(initialRoles);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All roles');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  const filteredRoles = useMemo(() => {
    const query = search.toLowerCase().trim();

    return roles.filter((role) => {
      const matchesSearch =
        role.title.toLowerCase().includes(query) ||
        role.category.toLowerCase().includes(query) ||
        role.skills.some((skill) => skill.toLowerCase().includes(query));

      const matchesFilter =
        filter === 'All roles' ||
        (filter === 'Published' && role.status === 'Published') ||
        (filter === 'Drafts' && role.status === 'Draft');

      return matchesSearch && matchesFilter;
    });
  }, [roles, search, filter]);

  const publishedCount = roles.filter(
    (role) => role.status === 'Published'
  ).length;

  const totalUsers = roles.reduce((sum, role) => sum + role.users, 0);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (role: Role) => {
    setEditingId(role.id);
    setForm({
      title: role.title,
      category: role.category,
      level: role.level,
      skills: role.skills.join(', '),
      status: role.status,
    });
    setError('');
    setMenuId(null);
    setModalOpen(true);
  };

  const saveRole = () => {
    if (!form.title.trim() || !form.skills.trim()) {
      setError('Please enter a role title and at least one skill.');
      return;
    }

    const skills = form.skills
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean);

    if (editingId !== null) {
      setRoles((current) =>
        current.map((role) =>
          role.id === editingId
            ? {
                ...role,
                title: form.title.trim(),
                category: form.category,
                level: form.level,
                skills,
                status: form.status,
                updated: 'Today',
              }
            : role
        )
      );
    } else {
      setRoles((current) => [
        {
          id: Math.max(0, ...current.map((role) => role.id)) + 1,
          title: form.title.trim(),
          category: form.category,
          level: form.level,
          skills,
          users: 0,
          status: form.status,
          updated: 'Today',
        },
        ...current,
      ]);
    }

    setModalOpen(false);
    setForm(emptyForm);
    setError('');
  };

  const deleteRole = (id: number) => {
    const role = roles.find((item) => item.id === id);
    if (!role) return;

    if (window.confirm(`Delete "${role.title}" from the role catalog?`)) {
      setRoles((current) => current.filter((item) => item.id !== id));
      setMenuId(null);
    }
  };

  return (
    <div className="admin-roles-page">
      <div className="admin-roles-heading">
        <div>
          <div className="admin-eyebrow">ADMINISTRATION / ROLE CATALOG</div>
          <h1>Role catalog</h1>
          <p>
            Manage career roles, required skills, and the role definitions
            available to members.
          </p>
        </div>
        <button className="admin-primary-button" onClick={openAddModal}>
          <Plus size={18} />
          Add new role
        </button>
      </div>

      <div className="admin-role-stats">
        <div className="admin-role-stat">
          <div className="admin-role-stat-icon">
            <BriefcaseBusiness size={20} />
          </div>
          <div>
            <span>Total roles</span>
            <strong>{roles.length}</strong>
            <small>In the catalog</small>
          </div>
        </div>

        <div className="admin-role-stat">
          <div className="admin-role-stat-icon">
            <Layers3 size={20} />
          </div>
          <div>
            <span>Published roles</span>
            <strong>{publishedCount}</strong>
            <small>Available for analysis</small>
          </div>
        </div>

        <div className="admin-role-stat">
          <div className="admin-role-stat-icon">
            <Users size={20} />
          </div>
          <div>
            <span>Role selections</span>
            <strong>{totalUsers}</strong>
            <small>Across listed roles</small>
          </div>
        </div>
      </div>

      <section className="admin-role-panel">
        <div className="admin-role-toolbar">
          <div>
            <h2>All career roles</h2>
            <p>Review and maintain the platform's role definitions.</p>
          </div>

          <div className="admin-role-controls">
            <div className="admin-role-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search roles or skills"
              />
              {search && (
                <button onClick={() => setSearch('')} aria-label="Clear search">
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="admin-role-filter">
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option>All roles</option>
                <option>Published</option>
                <option>Drafts</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
        </div>

        <div className="admin-role-table-wrap">
          <table className="admin-role-table">
            <thead>
              <tr>
                <th>ROLE</th>
                <th>CATEGORY</th>
                <th>REQUIRED SKILLS</th>
                <th>LEVEL</th>
                <th>MEMBERS</th>
                <th>STATUS</th>
                <th>UPDATED</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredRoles.map((role) => (
                <tr key={role.id}>
                  <td>
                    <div className="admin-role-name">
                      <div className="admin-role-name-icon">
                        <BriefcaseBusiness size={17} />
                      </div>
                      <strong>{role.title}</strong>
                    </div>
                  </td>
                  <td>
                    <span className="admin-role-category">{role.category}</span>
                  </td>
                  <td>
                    <div className="admin-role-skills">
                      {role.skills.slice(0, 3).map((skill) => (
                        <span key={skill}>{skill}</span>
                      ))}
                      {role.skills.length > 3 && (
                        <span className="admin-role-more">
                          +{role.skills.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{role.level}</td>
                  <td>
                    <span className="admin-role-members">
                      <Users size={14} />
                      {role.users}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`admin-role-status ${
                        role.status === 'Published' ? 'published' : 'draft'
                      }`}
                    >
                      <span />
                      {role.status}
                    </span>
                  </td>
                  <td>
                    <span className="admin-role-updated">
                      <Clock3 size={13} />
                      {role.updated}
                    </span>
                  </td>
                  <td>
                    <div className="admin-role-menu-wrap">
                      <button
                        className="admin-role-menu-button"
                        onClick={() =>
                          setMenuId(menuId === role.id ? null : role.id)
                        }
                        aria-label={`Actions for ${role.title}`}
                      >
                        <MoreHorizontal size={19} />
                      </button>

                      {menuId === role.id && (
                        <div className="admin-role-menu">
                          <button onClick={() => openEditModal(role)}>
                            <Pencil size={15} />
                            Edit role
                          </button>
                          <button
                            className="delete"
                            onClick={() => deleteRole(role.id)}
                          >
                            <Trash2 size={15} />
                            Delete role
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredRoles.length === 0 && (
            <div className="admin-role-empty">
              <Search size={25} />
              <strong>No roles found</strong>
              <span>Try another search or change the status filter.</span>
            </div>
          )}
        </div>

        <div className="admin-role-table-footer">
          <span>
            Showing {filteredRoles.length} of {roles.length} roles
          </span>
          <span>Role catalog · Sample data</span>
        </div>
      </section>

      {modalOpen && (
        <div
          className="admin-role-modal-backdrop"
          onClick={() => setModalOpen(false)}
        >
          <section
            className="admin-role-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-role-modal-heading">
              <div>
                <span>ROLE MANAGEMENT</span>
                <h2>{editingId !== null ? 'Edit role' : 'Create a role'}</h2>
                <p>
                  Define the role and skills used for career gap analysis.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-role-form">
              <label>
                Role title
                <input
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="e.g. Machine Learning Engineer"
                />
              </label>

              <div className="admin-role-form-row">
                <label>
                  Category
                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                  >
                    <option>Software Development</option>
                    <option>Data & Analytics</option>
                    <option>Cloud & Infrastructure</option>
                    <option>Design</option>
                    <option>Product & Management</option>
                    <option>Cybersecurity</option>
                  </select>
                </label>

                <label>
                  Experience level
                  <select
                    value={form.level}
                    onChange={(event) =>
                      setForm({ ...form, level: event.target.value })
                    }
                  >
                    <option>Entry level</option>
                    <option>Intermediate</option>
                    <option>Senior</option>
                    <option>Lead</option>
                  </select>
                </label>
              </div>

              <label>
                Required skills
                <textarea
                  value={form.skills}
                  onChange={(event) =>
                    setForm({ ...form, skills: event.target.value })
                  }
                  placeholder="Enter skills separated by commas, e.g. Python, SQL, AWS"
                  rows={3}
                />
                <small>Separate each skill with a comma.</small>
              </label>

              <label>
                Publication status
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target.value as 'Published' | 'Draft',
                    })
                  }
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </label>

              {error && <div className="admin-role-error">{error}</div>}

              <div className="admin-role-modal-actions">
                <button
                  className="admin-role-cancel"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button className="admin-primary-button" onClick={saveRole}>
                  <Check size={17} />
                  {editingId !== null ? 'Save changes' : 'Create role'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
