import { useEffect, useState, type FormEvent } from 'react';
import { Ban, Eye, Search, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { api, type AdminUser, type AdminUserDetail } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadUsers(nextSearch = search, nextRole = roleFilter, nextStatus = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const res = await api.listAdminUsers({
        search: nextSearch,
        role: nextRole,
        is_active: nextStatus,
      });
      setUsers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function handleFilterSubmit(event: FormEvent) {
    event.preventDefault();
    await loadUsers();
  }

  async function openDetails(target: AdminUser) {
    setDetailLoading(true);
    setError('');
    try {
      const res = await api.getAdminUserDetail(target.id);
      setSelectedDetail(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function toggleRole(target: AdminUser) {
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    setError('');
    setSuccess('');
    try {
      await api.updateUserRole(target.id, nextRole);
      setSuccess(`Updated ${target.email} role to ${nextRole}.`);
      await loadUsers();
      if (selectedDetail?.user.id === target.id) {
        await openDetails(target);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  }

  async function toggleStatus(target: AdminUser) {
    const nextActive = !target.is_active;
    setError('');
    setSuccess('');
    try {
      await api.updateUserStatus(target.id, nextActive);
      setSuccess(`${target.email} is now ${nextActive ? 'active' : 'disabled'}.`);
      await loadUsers();
      if (selectedDetail?.user.id === target.id) {
        await openDetails(target);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / USER MANAGEMENT</div>
          <h1>User management</h1>
          <p>Search registered accounts, inspect user details, assign roles, and manage access status.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <section className="panel">
        <form
          onSubmit={handleFilterSubmit}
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
              placeholder="Search by name or email..."
              style={{ border: 0, outline: 'none', padding: '9px 0', width: '100%', background: 'transparent' }}
            />
          </label>
          <select
            value={roleFilter}
            onChange={(e) => {
              const val = e.target.value;
              setRoleFilter(val);
              void loadUsers(search, val, statusFilter);
            }}
            className="admin-input"
            style={{ width: 'auto' }}
          >
            <option value="">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              void loadUsers(search, roleFilter, val);
            }}
            className="admin-input"
            style={{ width: 'auto' }}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Disabled</option>
          </select>
          <button type="submit" className="btn btn-dark btn-small">
            Apply filters
          </button>
        </form>

        {loading ? (
          <LoadingPanel text="Loading platform users..." />
        ) : users.length === 0 ? (
          <EmptyPanel
            icon={<Users size={22} />}
            title="No users matched"
            description="Adjust your search or filters to find accounts."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>USER</th>
                  <th style={{ padding: '10px 8px' }}>ROLE</th>
                  <th style={{ padding: '10px 8px' }}>STATUS</th>
                  <th style={{ padding: '10px 8px' }}>PROVIDERS</th>
                  <th style={{ padding: '10px 8px' }}>JOINED</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                      <td style={{ padding: '11px 8px' }}>
                        <b>{u.name}</b>
                        <br />
                        <small style={{ color: '#77776f' }}>{u.email}</small>
                      </td>
                      <td style={{ padding: '11px 8px', fontSize: '12px', color: 'var(--muted)' }}>
                        {u.role === 'admin' ? 'Admin' : 'User'}
                      </td>
                      <td style={{ padding: '11px 8px' }}>
                        <span className={`status-pill ${u.is_active ? 'progress' : 'missing'}`}>
                          {u.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td style={{ padding: '11px 8px', color: '#64645c' }}>
                        {u.auth_providers.join(', ')}
                      </td>
                      <td style={{ padding: '11px 8px', color: '#77776f' }}>
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '11px 8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-small"
                          onClick={() => void openDetails(u)}
                          disabled={detailLoading}
                        >
                          <Eye size={13} /> Details
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-small"
                          disabled={isSelf}
                          onClick={() => void toggleRole(u)}
                        >
                          <ShieldCheck size={13} /> {u.role === 'admin' ? 'Set user' : 'Make admin'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-small"
                          disabled={isSelf}
                          onClick={() => void toggleStatus(u)}
                        >
                          {u.is_active ? (
                            <>
                              <Ban size={13} /> Disable
                            </>
                          ) : (
                            <>
                              <UserCheck size={13} /> Enable
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedDetail && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="User details"
          onClick={() => setSelectedDetail(null)}
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-heading" style={{ marginBottom: '12px' }}>
              <div>
                <div className="eyebrow">USER DETAILS</div>
                <h3>{selectedDetail.user.name}</h3>
                <small className="muted">{selectedDetail.user.email}</small>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close user details"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                {selectedDetail.user.role === 'admin' ? 'Admin' : 'User'}
              </span>
              <span className={`status-pill ${selectedDetail.user.is_active ? 'progress' : 'missing'}`}>
                {selectedDetail.user.is_active ? 'Active' : 'Disabled'}
              </span>
              <span className="admin-chip">
                Providers: {selectedDetail.user.auth_providers.join(', ')}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                gap: '8px',
                marginBottom: '16px',
              }}
            >
              {[
                { label: 'Resumes', value: selectedDetail.stats.resumes },
                { label: 'Analyses', value: selectedDetail.stats.analyses },
                { label: 'Roadmaps', value: selectedDetail.stats.roadmaps },
                { label: 'Progress', value: selectedDetail.stats.progress_records },
                { label: 'Attempts', value: selectedDetail.stats.assessment_attempts },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    padding: '10px',
                    background: '#faf8f2',
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#8b887e' }}>
                    {stat.label.toUpperCase()}
                  </div>
                  <strong style={{ fontSize: '20px', fontFamily: 'Manrope, sans-serif' }}>
                    {stat.value}
                  </strong>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
              <div>
                <div className="eyebrow" style={{ marginBottom: '6px' }}>PROFILE SKILLS</div>
                {selectedDetail.profile.skills.length === 0 ? (
                  <p className="muted">No profile skills saved.</p>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedDetail.profile.skills.map((skill) => (
                      <span key={skill} className="admin-chip">{skill}</span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: '6px' }}>CAREER INTERESTS</div>
                {selectedDetail.profile.career_interests.length === 0 ? (
                  <p className="muted">No career interests listed.</p>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedDetail.profile.career_interests.map((interest) => (
                      <span key={interest} className="admin-chip">{interest}</span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', color: '#64645c', fontSize: '12px' }}>
                <div>
                  <b>Joined:</b> {new Date(selectedDetail.user.created_at).toLocaleString()}
                </div>
                <div>
                  <b>Last login:</b>{' '}
                  {selectedDetail.user.last_login_at
                    ? new Date(selectedDetail.user.last_login_at).toLocaleString()
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
