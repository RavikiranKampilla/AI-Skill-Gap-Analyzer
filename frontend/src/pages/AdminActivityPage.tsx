import { useEffect, useState, type FormEvent } from 'react';
import { Activity, Search, ShieldCheck } from 'lucide-react';
import {
  api,
  type AdminActivityItem,
  type AdminLogItem,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel } from '../components/ApiState';

const LOG_ACTIONS = [
  'user.role_update',
  'user.status_update',
  'skill.create',
  'skill.update',
  'skill.delete',
  'job_role.create',
  'job_role.update',
  'job_role.delete',
  'course.create',
  'course.update',
  'course.delete',
  'assessment.create',
  'assessment.update',
  'assessment.delete',
];

function formatDetails(details: Record<string, unknown>): string {
  const entries = Object.entries(details || {});
  if (entries.length === 0) return '—';
  return entries
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
    .join(' · ');
}

export default function AdminActivityPage() {
  const [activity, setActivity] = useState<AdminActivityItem[]>([]);
  const [logs, setLogs] = useState<AdminLogItem[]>([]);
  const [activitySearch, setActivitySearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAll(
    nextSearch = activitySearch,
    nextSource = sourceFilter,
    nextAction = actionFilter
  ) {
    setLoading(true);
    setError('');
    try {
      const [actRes, logRes] = await Promise.all([
        api.listAdminActivity({ search: nextSearch, target_source: nextSource }),
        api.listAdminLogs({ action: nextAction }),
      ]);
      setActivity(actRes.data);
      setLogs(logRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin activity.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleActivityFilter(event: FormEvent) {
    event.preventDefault();
    await loadAll();
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / ACTIVITY &amp; LOGS</div>
          <h1>Activity monitoring &amp; audit logs</h1>
          <p>Monitor user skill gap analyses and filter administrative governance actions.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}

      <section className="panel" style={{ marginBottom: '18px' }}>
        <div className="panel-heading">
          <div>
            <div className="eyebrow">USER ANALYSES</div>
            <h3>Recent skill gap activity ({activity.length})</h3>
          </div>
          <Activity size={18} color="#9c8a6b" />
        </div>

        <form
          onSubmit={handleActivityFilter}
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
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
              placeholder="Filter by target role name..."
              style={{ border: 0, outline: 'none', padding: '9px 0', width: '100%', background: 'transparent' }}
            />
          </label>
          <select
            className="admin-input"
            style={{ width: 'auto' }}
            value={sourceFilter}
            onChange={(e) => {
              const val = e.target.value;
              setSourceFilter(val);
              void loadAll(activitySearch, val, actionFilter);
            }}
          >
            <option value="">All sources</option>
            <option value="job_role">Catalog role</option>
            <option value="job_description">Custom JD</option>
          </select>
          <button type="submit" className="btn btn-dark btn-small">
            Filter
          </button>
        </form>

        {loading ? (
          <LoadingPanel text="Loading activity..." />
        ) : activity.length === 0 ? (
          <EmptyPanel
            icon={<Activity size={22} />}
            title="No matching activity"
            description="User skill gap analyses matching your filters will appear here."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>TARGET ROLE</th>
                  <th style={{ padding: '10px 8px' }}>SOURCE</th>
                  <th style={{ padding: '10px 8px' }}>READINESS</th>
                  <th style={{ padding: '10px 8px' }}>MATCHED / PARTIAL / MISSING</th>
                  <th style={{ padding: '10px 8px' }}>DATE</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <b>{item.job_role_name}</b>
                      <br />
                      <small style={{ color: '#8b887e' }}>User: {item.user_id.slice(-6)}</small>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#64645c' }}>
                      {item.target_source === 'job_role' ? 'Catalog role' : 'Custom JD'}
                    </td>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill progress">{item.readiness_score}%</span>
                    </td>
                    <td style={{ padding: '11px 8px' }}>
                      {item.matched_count} / {item.partial_count} / {item.missing_count}
                    </td>
                    <td style={{ padding: '11px 8px', color: '#77776f' }}>
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">SECURITY &amp; GOVERNANCE</div>
            <h3>Admin audit logs ({logs.length})</h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <select
              className="admin-input"
              style={{ width: 'auto' }}
              value={actionFilter}
              onChange={(e) => {
                const val = e.target.value;
                setActionFilter(val);
                void loadAll(activitySearch, sourceFilter, val);
              }}
              aria-label="Filter audit log action"
            >
              <option value="">All actions</option>
              {LOG_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
            <ShieldCheck size={18} color="#9c8a6b" />
          </div>
        </div>
        {loading ? (
          <LoadingPanel text="Loading audit logs..." />
        ) : logs.length === 0 ? (
          <p className="muted">No administrative actions match this filter.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>ACTION</th>
                  <th style={{ padding: '10px 8px' }}>RESOURCE</th>
                  <th style={{ padding: '10px 8px' }}>DETAILS</th>
                  <th style={{ padding: '10px 8px' }}>TIMESTAMP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill next">{log.action}</span>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#64645c' }}>
                      {log.resource_type || '—'}
                    </td>
                    <td style={{ padding: '11px 8px', fontSize: '12px', color: '#55564f' }}>
                      {formatDetails(log.details)}
                    </td>
                    <td style={{ padding: '11px 8px', color: '#77776f' }}>
                      {new Date(log.created_at).toLocaleString()}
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
