
import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

type ResumeFile = {
  file: File;
  uploadedAt: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export default function ResumePage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [resume, setResume] = useState<ResumeFile | null>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const formatSize = (bytes: number) => {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleFile = (file?: File) => {
    if (!file) return;

    setError('');

    const extension = file.name.split('.').pop()?.toLowerCase();
    const validExtension = extension === 'pdf' || extension === 'docx';

    if (!validExtension || !ACCEPTED_TYPES.includes(file.type)) {
      setError('Please upload a valid PDF or DOCX document.');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('File size must be 5 MB or less.');
      return;
    }

    if (file.size === 0) {
      setError('The selected file is empty. Please choose another file.');
      return;
    }

    setResume({
      file,
      uploadedAt: new Date().toLocaleDateString(),
    });

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const removeResume = () => {
    setResume(null);
    setError('');

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  return (
    <div className="resume-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / RESUME</div>
          <h1>Resume management</h1>
          <p>
            Upload your resume and prepare your experience for skill analysis.
          </p>
        </div>
      </div>

      <section className="resume-intro">
        <div className="resume-intro-icon">
          <FileText size={23} />
        </div>

        <div>
          <h2>Your experience, understood.</h2>
          <p>
            Start with your latest resume. Your skills and experience will be
            used to understand your current career profile.
          </p>
        </div>
      </section>

      <section className="panel resume-upload-panel">
        <div className="resume-section-heading">
          <div>
            <span className="eyebrow">DOCUMENT UPLOAD</span>
            <h3>Upload your resume</h3>
            <p>Choose the latest version of your resume to get started.</p>
          </div>

          <div className="resume-format-label">
            PDF / DOCX
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="resume-hidden-input"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />

        {!resume ? (
          <div
            className={`resume-dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files?.[0]);
            }}
          >
            <div className="resume-upload-icon">
              <CloudUpload size={29} />
            </div>

            <h3>Drop your resume here</h3>

            <p>
              or choose a document from your computer
            </p>

            <button
              type="button"
              className="btn btn-amber"
              onClick={openFilePicker}
            >
              <Upload size={16} />
              Choose file
            </button>

            <span className="resume-upload-hint">
              Supported formats: PDF and DOCX · Maximum size: 5 MB
            </span>
          </div>
        ) : (
          <div className="resume-file-card">
            <div className="resume-file-icon">
              <FileText size={23} />
            </div>

            <div className="resume-file-details">
              <strong>{resume.file.name}</strong>
              <span>
                {formatSize(resume.file.size)} · Added {resume.uploadedAt}
              </span>
              <span className="resume-file-ready">
                <CheckCircle2 size={14} />
                File selected successfully
              </span>
            </div>

            <div className="resume-file-actions">
              <button
                type="button"
                className="resume-icon-action"
                onClick={openFilePicker}
                aria-label="Replace resume"
                title="Replace resume"
              >
                <RefreshCw size={17} />
              </button>

              <button
                type="button"
                className="resume-icon-action danger"
                onClick={removeResume}
                aria-label="Remove resume"
                title="Remove resume"
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="resume-error">
            <AlertCircle size={16} />
            {error}
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        )}
      </section>

      <div className="resume-bottom-grid">
        <section className="panel resume-info-panel">
          <span className="eyebrow">WHAT HAPPENS NEXT</span>
          <h3>From resume to career insights</h3>

          <div className="resume-process-list">
            <div className="resume-process-item">
              <span className="resume-process-number">01</span>
              <div>
                <strong>Resume processing</strong>
                <p>Your document is prepared for information extraction.</p>
              </div>
            </div>

            <div className="resume-process-item">
              <span className="resume-process-number">02</span>
              <div>
                <strong>Skill identification</strong>
                <p>Technical skills and relevant experience are identified.</p>
              </div>
            </div>

            <div className="resume-process-item">
              <span className="resume-process-number">03</span>
              <div>
                <strong>Career comparison</strong>
                <p>Your skills can be compared against a target job role.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="panel resume-status-panel">
          <span className="eyebrow">RESUME STATUS</span>

          <div className="resume-status-content">
            <div className="resume-status-icon">
              {resume ? (
                <CheckCircle2 size={24} />
              ) : (
                <FileText size={24} />
              )}
            </div>

            <h3>{resume ? 'Ready for analysis' : 'No resume uploaded'}</h3>

            <p>
              {resume
                ? 'Your document is selected. Resume processing will be available once the backend integration is connected.'
                : 'Upload a PDF or DOCX resume to begin building your career profile.'}
            </p>

            {!resume && (
              <button
                type="button"
                className="btn btn-dark"
                onClick={openFilePicker}
              >
                Upload resume
                <Upload size={15} />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
