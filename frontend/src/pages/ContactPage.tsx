import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');

type FormStatus = 'idle' | 'sending' | 'sent' | 'error' | 'not-connected';

export default function ContactPage() {
  const [status, setStatus] = useState<FormStatus>('idle');

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());

    if (!API_BASE_URL) {
      setStatus('not-connected');
      return;
    }

    setStatus('sending');
    try {
      const response = await fetch(`${API_BASE_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error('Message could not be sent');
      setStatus('sent');
      form.reset();
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="contact-page">
      <header className="contact-header">
        <Link to="/" aria-label="Skillspan home"><Brand /></Link>
        <Link to="/" className="contact-back"><ArrowLeft size={16} /> Back to home</Link>
      </header>

      <main className="contact-main">
        <section className="contact-intro">
          <span className="eyebrow">WE’RE HERE TO HELP</span>
          <h1>Let’s talk about<br /><em>your next move.</em></h1>
          <p>Have a question about Skillspan, need help with your account, or want to share an idea? Send us a message and tell us what’s on your mind.</p>
          <div className="contact-note">
            <span><MessageCircle size={19} /></span>
            <div><strong>A real person will read your message.</strong><small>Share a little context so we can understand how to help.</small></div>
          </div>
        </section>

        <section className="contact-form-card">
          <div className="contact-card-heading"><span className="contact-mail-icon"><Mail size={20} /></span><div><h2>Send us a message</h2><p>Fields marked with * are required.</p></div></div>
          {status === 'sent' ? (
            <div className="contact-result success"><strong>Thanks for reaching out.</strong><p>Your message has been submitted.</p><button type="button" className="btn btn-dark" onClick={() => setStatus('idle')}>Send another message</button></div>
          ) : (
            <form className="contact-form" onSubmit={sendMessage}>
              <div className="contact-field-row">
                <label>Your name *<input name="name" autoComplete="name" placeholder="Enter your name" required /></label>
                <label>Email address *<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
              </div>
              <label>What is this about? *
                <select name="topic" required defaultValue="">
                  <option value="" disabled>Select a topic</option>
                  <option>Account and sign-in</option>
                  <option>Resume or skill analysis</option>
                  <option>Learning roadmap</option>
                  <option>Feedback or suggestion</option>
                  <option>Something else</option>
                </select>
              </label>
              <label>Your message *<textarea name="message" rows={6} placeholder="Tell us how we can help..." required minLength={10} /></label>
              {status === 'error' && <p className="contact-form-message error">We couldn’t send your message. Please try again in a moment.</p>}
              {status === 'not-connected' && <p className="contact-form-message">The contact service is not connected yet. Your form is ready; it needs the backend contact endpoint to send messages.</p>}
              <button className="btn btn-amber contact-submit" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'} <ArrowRight size={17} /></button>
            </form>
          )}
        </section>
      </main>

      <footer className="contact-footer"><span>© 2026 Skillspan. All rights reserved.</span><nav><Link to="/terms">Terms &amp; Conditions</Link><Link to="/privacy">Privacy Policy</Link><Link to="/cookies">Cookie Policy</Link></nav></footer>
    </div>
  );
}
