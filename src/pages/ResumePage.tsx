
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
  ArrowRight,
  UserRound,
  BriefcaseBusiness,
  GraduationCap,
  Sparkles,
  Pencil,
  Plus,
  Check,
  Code2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type ResumeFile = {
  file: File;
  uploadedAt: string;
};

type SkillGroup = {
  category: string;
  skills: string[];
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const INITIAL_SKILLS: SkillGroup[] = [
  {
    category: 'Programming languages',
    skills: ['Java', 'Python', 'JavaScript', 'SQL'],
  },
  {
    category: 'Frontend development',
    skills: ['React', 'HTML', 'CSS', 'TypeScript'],
  },
  {
    category: 'Backend development',
    skills: ['Spring Boot', 'REST APIs', 'Node.js'],
  },
  {
    category: 'Databases and tools',
    skills: ['MongoDB', 'MySQL', 'Git', 'Postman'],
  },
];

export default function ResumePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const [resume, setResume] = useState<ResumeFile | null>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [editingSkills, setEditingSkills] = useState(false);
  const [skillGroups, setSkillGroups] = useState(INITIAL_SKILLS);
  const [newSkill, setNewSkill] = useState('');
  const [activeCategory, setActiveCategory] = useState('Programming languages');

  const formatSize = (bytes: number) =>
    `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  const handleFile = (file?: File) => {
    if (!file) return;

    setError('');

    const extension = file.name.split('.').pop()?.toLowerCase();
    const validExtension = extension === 'pdf' || extension === 'docx';

    if (!validExtension) {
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
    setShowResults(false);

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const removeResume = () => {
    setResume(null);
    setShowResults(false);
    setError('');

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const addSkill = () => {
    const value = newSkill.trim();

    if (!value) return;

    setSkillGroups((groups) =>
      groups.map((group) =>
        group.category === activeCategory &&
        !group.skills.some((skill) => skill.toLowerCase() === value.toLowerCase())
          ? { ...group, skills: [...group.skills, value] }
          : group
      )
    );

    setNewSkill('');
  };

  const removeSkill = (category: string, skillToRemove: string) => {
    setSkillGroups((groups) =>
      groups.map((group) =>
        group.category === category
          ? {
              ...group,
              skills: group.skills.filter((skill) => skill !== skillToRemove),
            }
          : group
      )
    );
  };

  const totalSkills = skillGroups.reduce(
    (total, group) => total + group.skills.length,
    0
  );

  return (
    <div className="resume-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / RESUME</div>
          <h1>Resume management</h1>
          <p>
            Upload your resume, review your professional information and
            organise your extracted skills.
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
            Review your professional profile and prepare your skills for
            career gap analysis.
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
          <div className="resume-format-label">PDF / DOCX</div>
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
            <p>or choose a document from your computer</p>
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => inputRef.current?.click()}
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
                onClick={() => inputRef.current?.click()}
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

        {resume && (
          <div className="resume-preview-action">
            <div>
              <strong>Ready to review your resume?</strong>
              <p>Open the sample parsing results interface.</p>
            </div>
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => setShowResults(true)}
            >
              View parsing results
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>

      {showResults && resume && (
        <section className="resume-results-section">
          <div className="resume-results-heading">
            <div>
              <span className="eyebrow">RESUME INSIGHTS</span>
              <h2>Parsing results</h2>
              <p>
                Review the information and skills presented in your
                professional profile.
              </p>
            </div>
            <span className="resume-demo-label">
              <Sparkles size={14} />
              Sample preview
            </span>
          </div>

          <div className="resume-demo-notice">
            <Sparkles size={17} />
            <p>
              This is illustrative sample content for the frontend preview.
              Your actual resume information will appear here after backend
              parsing is integrated.
            </p>
          </div>

          <div className="resume-result-stats">
            <div className="resume-result-stat">
              <span className="resume-result-stat-icon">
                <Code2 size={19} />
              </span>
              <div>
                <strong>{totalSkills}</strong>
                <span>Identified skills</span>
              </div>
            </div>
            <div className="resume-result-stat">
              <span className="resume-result-stat-icon">
                <BriefcaseBusiness size={19} />
              </span>
              <div>
                <strong>2</strong>
                <span>Work experiences</span>
              </div>
            </div>
            <div className="resume-result-stat">
              <span className="resume-result-stat-icon">
                <GraduationCap size={19} />
              </span>
              <div>
                <strong>2</strong>
                <span>Education entries</span>
              </div>
            </div>
          </div>

          <section className="panel resume-result-panel">
            <div className="resume-result-panel-heading">
              <div className="resume-result-title">
                <UserRound size={19} />
                <div>
                  <h3>Personal information</h3>
                  <p>Professional identity and contact details</p>
                </div>
              </div>
              <span className="resume-sample-tag">Sample data</span>
            </div>

            <div className="resume-person-grid">
              <div>
                <span>Full name</span>
                <strong>Alex Morgan</strong>
              </div>
              <div>
                <span>Email address</span>
                <strong>alex.morgan@example.com</strong>
              </div>
              <div>
                <span>Phone number</span>
                <strong>+91 98765 43210</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>Hyderabad, India</strong>
              </div>
            </div>
          </section>

          <section className="panel resume-result-panel">
            <div className="resume-result-panel-heading">
              <div className="resume-result-title">
                <Code2 size={19} />
                <div>
                  <h3>Extracted skills</h3>
                  <p>Skills grouped by professional category</p>
                </div>
              </div>
              <button
                type="button"
                className="resume-edit-button"
                onClick={() => setEditingSkills(!editingSkills)}
              >
                {editingSkills ? <Check size={15} /> : <Pencil size={15} />}
                {editingSkills ? 'Done editing' : 'Edit skills'}
              </button>
            </div>

            <div className="resume-skill-groups">
              {skillGroups.map((group) => (
                <div className="resume-skill-group" key={group.category}>
                  <div className="resume-skill-group-heading">
                    <strong>{group.category}</strong>
                    <span>{group.skills.length} skills</span>
                  </div>
                  <div className="resume-result-tags">
                    {group.skills.map((skill) => (
                      <span className="resume-result-tag" key={skill}>
                        {skill}
                        {editingSkills && (
                          <button
                            type="button"
                            onClick={() => removeSkill(group.category, skill)}
                            aria-label={`Remove ${skill}`}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  {editingSkills && (
                    <div className="resume-add-skill">
                      <button
                        type="button"
                        className="resume-add-category"
                        onClick={() => setActiveCategory(group.category)}
                      >
                        {activeCategory === group.category
                          ? 'Selected category'
                          : 'Add to this category'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {editingSkills && (
              <div className="resume-skill-input-row">
                <input
                  value={newSkill}
                  onChange={(event) => setNewSkill(event.target.value)}
                  placeholder={`Add a skill to ${activeCategory}`}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addSkill();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={addSkill}
                >
                  <Plus size={15} />
                  Add skill
                </button>
              </div>
            )}
          </section>

          <section className="panel resume-result-panel">
            <div className="resume-result-panel-heading">
              <div className="resume-result-title">
                <BriefcaseBusiness size={19} />
                <div>
                  <h3>Work experience</h3>
                  <p>Professional roles and responsibilities</p>
                </div>
              </div>
              <span className="resume-sample-tag">Sample data</span>
            </div>

            <div className="resume-timeline">
              <div className="resume-timeline-item">
                <span className="resume-timeline-dot" />
                <div>
                  <h4>Junior Software Developer</h4>
                  <strong>Tech Solutions Pvt. Ltd.</strong>
                  <span>2024 – Present · Hyderabad</span>
                  <p>
                    Worked on web application development, REST API
                    integration and database-driven application features.
                  </p>
                </div>
              </div>
              <div className="resume-timeline-item">
                <span className="resume-timeline-dot" />
                <div>
                  <h4>Software Development Intern</h4>
                  <strong>Digital Labs</strong>
                  <span>2023 – 2024 · Remote</span>
                  <p>
                    Assisted with frontend development, debugging and
                    collaborative software projects.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="panel resume-result-panel">
            <div className="resume-result-panel-heading">
              <div className="resume-result-title">
                <GraduationCap size={19} />
                <div>
                  <h3>Education</h3>
                  <p>Academic qualifications</p>
                </div>
              </div>
              <span className="resume-sample-tag">Sample data</span>
            </div>

            <div className="resume-education-list">
              <div>
                <strong>Bachelor of Technology</strong>
                <span>Computer Science and Engineering</span>
                <small>2023 – 2027</small>
              </div>
              <div>
                <strong>Higher Secondary Education</strong>
                <span>Science and Mathematics</span>
                <small>2021 – 2023</small>
              </div>
            </div>
          </section>

          <div className="resume-results-footer">
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => setShowResults(false)}
            >
              Back to upload
            </button>
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => navigate('/app/analysis')}
            >
              Continue to skill analysis
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      )}

      {!showResults && (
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
              <h3>{resume ? 'Ready for preview' : 'No resume uploaded'}</h3>
              <p>
                {resume
                  ? 'Your document is selected. You can open the sample parsing results.'
                  : 'Upload a PDF or DOCX resume to begin building your career profile.'}
              </p>
              {!resume && (
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => inputRef.current?.click()}
                >
                  Upload resume
                  <Upload size={15} />
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
