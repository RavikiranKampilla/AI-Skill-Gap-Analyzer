import { useEffect, useState, type FormEvent } from 'react';
import {
  BriefcaseBusiness,
  GraduationCap,
  Mail,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  api,
  type EducationEntry,
  type ExperienceEntry,
  type UserProfile,
} from '../services/api';
import { ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function ProfilePage() {
  const { user, logoutAll } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [name, setName] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getProfile();
        if (!active) return;
        setProfile(res.data);
        setName(res.data.name);
        setSkillsText(res.data.skills.join(', '));
        setInterestsText(res.data.career_interests.join(', '));
        setEducation(res.data.education || []);
        setExperience(res.data.experience || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load profile.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const cleanedEdu = education.filter((e) => e.institution.trim() && e.degree.trim());
      const cleanedExp = experience.filter((e) => e.company.trim() && e.title.trim());
      const res = await api.updateProfile({
        name: name.trim(),
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        career_interests: interestsText.split(',').map((s) => s.trim()).filter(Boolean),
        education: cleanedEdu,
        experience: cleanedExp,
      });
      setProfile(res.data);
      setSkillsText(res.data.skills.join(', '));
      setInterestsText(res.data.career_interests.join(', '));
      setEducation(res.data.education);
      setExperience(res.data.experience);
      setSuccess('Profile saved to MongoDB.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingPanel text="Loading your profile..." />;

  const initials = (name || user?.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="profile-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / PROFILE</div>
          <h1>Profile &amp; skills</h1>
          <p>Keep your skills, education, experience, and career goals up to date.</p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => void logoutAll()}
        >
          Sign out all devices
        </button>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <section className="panel" style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '18px' }}>
        <div
          className="avatar"
          style={{ width: '56px', height: '56px', fontSize: '18px' }}
        >
          {initials}
        </div>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <h3 style={{ margin: 0 }}>{profile?.name || user?.name}</h3>
          <p className="muted" style={{ margin: '4px 0 0', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Mail size={14} /> {profile?.email || user?.email}
          </p>
          <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
            {profile?.role === 'admin' ? 'Admin' : 'User'}
          </p>
        </div>
      </section>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">BASIC DETAILS</div>
              <h3>Personal &amp; skill summary</h3>
            </div>
            <UserRound size={18} color="#9c8a6b" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Full name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Email (managed by Firebase)
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400, background: '#f4f1e9', color: '#77776f' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Self-reported skills (comma-separated)
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="Python, FastAPI, MongoDB, React"
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Career interests (comma-separated)
              <input
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="Backend Developer, AI Engineer"
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">ACADEMICS</div>
              <h3>Education</h3>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => setEducation((prev) => [...prev, { institution: '', degree: '', field_of_study: '', start_year: undefined, end_year: undefined }])}
            >
              <Plus size={14} /> Add education
            </button>
          </div>
          {education.length === 0 ? (
            <p className="muted">No education entries added yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {education.map((edu, idx) => (
                <div key={idx} style={{ border: '1px solid var(--line)', borderRadius: '7px', padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Institution
                    <input value={edu.institution} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, institution: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Degree
                    <input value={edu.degree} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, degree: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Field of study
                    <input value={edu.field_of_study || ''} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, field_of_study: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'end' }}>
                    <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                      End year
                      <input type="number" min={1950} max={2100} value={edu.end_year ?? ''} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, end_year: e.target.value ? Number(e.target.value) : null } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                    </label>
                    <button type="button" className="btn btn-outline btn-small" onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))} aria-label="Remove education">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: '8px', display: 'flex', gap: '6px', alignItems: 'center', color: '#8b887e', fontSize: '11px' }}>
            <GraduationCap size={14} /> Education details help contextualize your career profile.
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">BACKGROUND</div>
              <h3>Experience</h3>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => setExperience((prev) => [...prev, { company: '', title: '', start_date: '', end_date: '', is_current: false, description: '' }])}
            >
              <Plus size={14} /> Add experience
            </button>
          </div>
          {experience.length === 0 ? (
            <p className="muted">No work or internship experience added yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {experience.map((exp, idx) => (
                <div key={idx} style={{ border: '1px solid var(--line)', borderRadius: '7px', padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Company
                    <input value={exp.company} onChange={(e) => setExperience((prev) => prev.map((it, i) => (i === idx ? { ...it, company: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Role / Title
                    <input value={exp.title} onChange={(e) => setExperience((prev) => prev.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                    Start
                    <input value={exp.start_date || ''} placeholder="2024-05" onChange={(e) => setExperience((prev) => prev.map((it, i) => (i === idx ? { ...it, start_date: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                  </label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'end' }}>
                    <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700 }}>
                      End
                      <input value={exp.end_date || ''} placeholder="Present" onChange={(e) => setExperience((prev) => prev.map((it, i) => (i === idx ? { ...it, end_date: e.target.value } : it)))} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
                    </label>
                    <button type="button" className="btn btn-outline btn-small" onClick={() => setExperience((prev) => prev.filter((_, i) => i !== idx))} aria-label="Remove experience">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: '8px', display: 'flex', gap: '6px', alignItems: 'center', color: '#8b887e', fontSize: '11px' }}>
            <BriefcaseBusiness size={14} /> Add internships, freelance roles, or full-time positions.
          </div>
        </section>

        <div>
          <button type="submit" className="btn btn-amber" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save profile changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
