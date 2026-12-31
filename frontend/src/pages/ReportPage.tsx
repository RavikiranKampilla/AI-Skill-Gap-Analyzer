import { useEffect, useState } from 'react';
import { FileDown, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, type HistoryEntry } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function ReportPage() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getHistory(1, 50);
        if (active) setHistory(res.data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load reports.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleDownload(analysisId: string) {
    setDownloadingId(analysisId);
    setError('');
    setSuccess('');
    try {
      await api.downloadAnalysisPdf(analysisId);
      setSuccess('PDF report download started.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setDownloadingId(null);
    }
  }

  if (loading) return <LoadingPanel text="Loading downloadable reports..." />;

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / REPORTS</div>
          <h1>Skill gap PDF reports</h1>
          <p>Download structured ReportLab PDF reports for any saved skill gap analysis.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {history.length === 0 ? (
        <EmptyPanel
          icon={<FileText size={24} />}
          title="No reports available yet"
          description="Complete a skill gap analysis first to generate a downloadable PDF report."
          action={<Link to="/app/analysis" className="btn btn-amber">Run skill gap analysis</Link>}
        />
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">AVAILABLE EXPORTS</div>
              <h3>Saved analysis reports ({history.length})</h3>
            </div>
          </div>
          {history.map((item) => (
            <div className="task-row" key={item.id}>
              <div className="task-icon"><FileText size={16} /></div>
              <div className="task-copy">
                <b>{item.job_role_name}</b>
                <small>
                  {new Date(item.created_at).toLocaleString()} · {item.matched_count} matched · {item.partial_count} partial · {item.missing_count} missing
                </small>
              </div>
              <span className="status-pill progress">{item.readiness_score}% ready</span>
              <button
                type="button"
                className="btn btn-amber btn-small"
                onClick={() => void handleDownload(item.analysis_id)}
                disabled={downloadingId === item.analysis_id}
              >
                <FileDown size={14} />
                {downloadingId === item.analysis_id ? 'Preparing...' : 'Download PDF'}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
