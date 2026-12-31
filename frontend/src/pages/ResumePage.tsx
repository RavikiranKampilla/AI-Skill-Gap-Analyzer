import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  FileText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  api,
  type ExtractedSkill,
  type ResumeDetail,
  type ResumeSummary,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ResumePage() {
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [selected, setSelected] = useState<ResumeDetail | null>(null);
  const [extractedSkills, setExtractedSkills] = useState<ExtractedSkill[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadResumes() {
    setLoading(true);
    setError('');
    try {
      const res = await api.listResumes();
      setResumes(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load resumes.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadResumes();
  }, []);

  async function handleUpload(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError('Select a PDF or DOCX resume file first.');
      return;
    }
    setUploading(true);
    setError('');
    setSuccess('');
    setExtractedSkills([]);
    try {
      const res = await api.uploadResume(file);
      setSelected(res.data);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setSuccess('Resume uploaded and parsed successfully.');
      await loadResumes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleView(id: string) {
    setError('');
    setExtractedSkills([]);
    try {
      const res = await api.getResume(id);
      setSelected(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resume details.');
    }
  }

  async function handleExtract(resumeId: string) {
    setExtracting(true);
    setError('');
    try {
      const res = await api.extractSkills({ resume_id: resumeId, use_semantic: false });
      setExtractedSkills(res.data.skills);
      setSuccess(`Extracted ${res.data.total_skills} evidence-backed skills using ${res.data.nlp_engine}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill extraction failed.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleDelete(id: string) {
    setError('');
    setSuccess('');
    try {
      await api.deleteResume(id);
      if (selected?.id === id) {
        setSelected(null);
        setExtractedSkills([]);
      }
      setResumes((prev) => prev.filter((r) => r.id !== id));
      setSuccess('Resume deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete resume.');
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / RESUME</div>
          <h1>Resume upload &amp; parsing</h1>
          <p>Upload PDF or DOCX resumes (max 5 MB). Extract text, sections, contacts, and evidence-backed skills.</p>
        </div>
        <Link to="/app/analysis" className="btn btn-amber">
          Run gap analysis <ArrowRight size={16} />
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <section className="panel" style={{ marginBottom: '18px' }}>
        <div className="panel-heading">
          <div>
            <div className="eyebrow">UPLOAD FILE</div>
            <h3>Add a new resume</h3>
          </div>
          <Upload size={18} color="#9c8a6b" />
        </div>
        <form onSubmit={handleUpload} style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            style={{ fontSize: '13px' }}
          />
          <button type="submit" className="btn btn-dark" disabled={uploading || !file}>
            <Upload size={15} /> {uploading ? 'Uploading & parsing...' : 'Upload & parse'}
          </button>
        </form>
      </section>

      {loading ? (
        <LoadingPanel text="Loading uploaded resumes..." />
      ) : resumes.length === 0 ? (
        <EmptyPanel
          icon={<FileText size={24} />}
          title="No resumes uploaded yet"
          description="Upload a PDF or DOCX resume above to extract text and analyze your current skills."
        />
      ) : (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">LIBRARY</div>
              <h3>Your resumes ({resumes.length})</h3>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>FILENAME</th>
                  <th style={{ padding: '10px 8px' }}>STATUS</th>
                  <th style={{ padding: '10px 8px' }}>WORDS</th>
                  <th style={{ padding: '10px 8px' }}>SIZE</th>
                  <th style={{ padding: '10px 8px' }}>UPLOADED</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {resumes.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '12px 8px' }}><strong>{r.original_filename}</strong></td>
                    <td style={{ padding: '12px 8px' }}>
                      <span className={`status-pill ${r.parse_status === 'parsed' ? 'progress' : 'missing'}`}>
                        {r.parse_status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 8px' }}>{r.word_count}</td>
                    <td style={{ padding: '12px 8px' }}>{formatBytes(r.file_size_bytes)}</td>
                    <td style={{ padding: '12px 8px', color: '#77776f' }}>{new Date(r.uploaded_at).toLocaleString()}</td>
                    <td style={{ padding: '12px 8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-outline btn-small" onClick={() => void handleView(r.id)}>
                        <Eye size={13} /> Inspect
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void api.downloadResume(r.id, r.original_filename).catch((e) => setError(e.message))}
                        aria-label="Download resume"
                      >
                        <Download size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(r.id)}
                        aria-label="Delete resume"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selected && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">PARSED DOCUMENT</div>
              <h3>{selected.original_filename}</h3>
            </div>
            <button
              type="button"
              className="btn btn-amber btn-small"
              onClick={() => void handleExtract(selected.id)}
              disabled={extracting}
            >
              <Sparkles size={14} /> {extracting ? 'Extracting...' : 'Extract skills (NLP)'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', fontSize: '12px', marginBottom: '12px', color: '#55564f' }}>
            <span><b>Words:</b> {selected.parsed_data.word_count}</span>
            <span><b>Emails:</b> {selected.parsed_data.emails.join(', ') || 'None'}</span>
            <span><b>Links:</b> {selected.parsed_data.links.join(', ') || 'None'}</span>
            <span><b>Sections:</b> {Object.keys(selected.parsed_data.sections).join(', ') || 'None'}</span>
          </div>
          <pre
            style={{
              background: '#f4f1e9',
              border: '1px solid var(--line)',
              borderRadius: '7px',
              padding: '14px',
              maxHeight: '260px',
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              fontSize: '12px',
              margin: 0,
            }}
          >
            {selected.extracted_text || 'No readable text was extracted (possible scanned/image PDF).'}
          </pre>
        </section>
      )}

      {extractedSkills.length > 0 && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">EVIDENCE-BACKED SKILLS</div>
              <h3>{extractedSkills.length} skills extracted</h3>
            </div>
          </div>
          <div className="gap-list">
            {extractedSkills.map((skill) => (
              <div className="gap-item" key={skill.normalized_name}>
                <div>
                  <b>{skill.skill_name}</b>
                  <small>{skill.category} · {skill.match_type} match · {skill.occurrences}x</small>
                </div>
                <span className="status-pill progress">{skill.proficiency_level}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
