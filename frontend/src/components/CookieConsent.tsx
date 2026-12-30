import { useState } from 'react';
import { Cookie, Settings2, X } from 'lucide-react';

type CookieConsentValue = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  savedAt: string;
};

const STORAGE_KEY = 'skillspan-cookie-consent-v4';

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === null;
    } catch {
      return true;
    }
  });
  const [showPreferences, setShowPreferences] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  function saveConsent(allowAnalytics: boolean, allowMarketing: boolean) {
    const consent: CookieConsentValue = {
      necessary: true,
      analytics: allowAnalytics,
      marketing: allowMarketing,
      savedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
    } catch {
      return;
    }

    setIsVisible(false);
    setShowPreferences(false);
  }

  if (!isVisible) return null;

  return (
    <>
      <div className="cookie-backdrop" />
      <section
        className="cookie-banner"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-title"
      >
        <div className="cookie-icon">
          <Cookie size={24} />
        </div>
        <div className="cookie-copy">
          <h2 id="cookie-title">Your privacy matters</h2>
          <p>
            Skillspan uses necessary cookies to keep the website working. With
            your permission, we may also use optional cookies to understand site
            usage and improve your experience. You can accept, reject, or
            customise optional cookies.
          </p>
          <div className="cookie-links">
            <a href="/cookies">Cookie policy</a>
            <span aria-hidden="true">·</span>
            <a href="/privacy">Privacy policy</a>
          </div>
        </div>
        <div className="cookie-actions">
          <button className="btn btn-outline" onClick={() => saveConsent(false, false)}>
            Reject optional
          </button>
          <button className="btn btn-outline" onClick={() => setShowPreferences(true)}>
            <Settings2 size={16} /> Preferences
          </button>
          <button className="btn btn-amber" onClick={() => saveConsent(true, true)}>
            Accept all
          </button>
        </div>
      </section>
      {showPreferences && (
        <div className="preferences-overlay">
          <section
            className="preferences-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="preferences-title"
          >
            <button
              className="cookie-close"
              aria-label="Close preferences"
              onClick={() => setShowPreferences(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow">YOUR PRIVACY</span>
            <h2 id="preferences-title">Cookie preferences</h2>
            <p className="muted">
              Choose which optional cookies Skillspan may use. Necessary cookies
              are always active because they support core website functions.
            </p>
            <div className="preference-row">
              <div>
                <b>Necessary cookies</b>
                <p>Required for security, navigation, and remembering your privacy choices.</p>
              </div>
              <span className="always-on">Always on</span>
            </div>
            <label className="preference-row">
              <div>
                <b>Analytics cookies</b>
                <p>Help us understand how visitors use Skillspan so we can improve the experience.</p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={event => setAnalytics(event.target.checked)}
              />
            </label>
            <label className="preference-row">
              <div>
                <b>Marketing cookies</b>
                <p>May be used to measure campaigns and make promotional content more relevant.</p>
              </div>
              <input
                type="checkbox"
                checked={marketing}
                onChange={event => setMarketing(event.target.checked)}
              />
            </label>
            <div className="preferences-actions">
              <button className="btn btn-outline" onClick={() => saveConsent(false, false)}>
                Reject optional
              </button>
              <button
                className="btn btn-amber"
                onClick={() => saveConsent(analytics, marketing)}
              >
                Save preferences
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
