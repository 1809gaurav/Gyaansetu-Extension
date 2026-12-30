import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { api, fieldError, preferencePreset } from './api';
import { AmbientEffects, CursorAccent, MagneticPills, RevealObserver } from './effects';

const AuthContext = createContext(null);
const LanguageContext = createContext('en-IN');
const defaultPrefs = {
  theme: 'default',
  fontStyle: 'system',
  fontScale: 100,
  ttsSpeed: 1,
  speechLang: 'en-IN',
  focusModeEnabled: false,
  controlBarEnabled: false,
  captionsEnabled: false,
  visualFlashesEnabled: false
};
const needs = [
  ['visual', 'Visual support', 'High contrast and adjustable text size'],
  ['hearing', 'Hearing support', 'Captions and visual sound alerts'],
  ['cognitive', 'Cognitive support', 'A calmer layout and readable type'],
  ['motor', 'Motor support', 'An easier-to-reach control bar'],
  ['none', 'No specific support needs', 'Start with the standard settings']
];
const strings = {
  'en-IN': { home: 'Home', about: 'About', download: 'Download', login: 'Log in', signup: 'Create account', dashboard: 'Dashboard' },
  'hi-IN': { home: 'होम', about: 'परिचय', download: 'डाउनलोड', login: 'लॉग इन', signup: 'खाता बनाएँ', dashboard: 'डैशबोर्ड' }
};

function useAuth() {
  return useContext(AuthContext);
}

function useText() {
  const language = useContext(LanguageContext);
  return (key) => strings[language][key] || strings['en-IN'][key];
}

function ButtonLink({ to, children, secondary = false, ...props }) {
  return <Link className={`pill-button${secondary ? ' secondary' : ''}`} to={to} {...props}>{children}</Link>;
}

function Header() {
  const auth = useAuth();
  const t = useText();
  const language = useContext(LanguageContext);
  const setLanguage = auth.setLanguage;
  return (
    <header className="site-header">
      <Link to="/" className="brand" aria-label="Gyaansetu">
        <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 24"><path d="M2 21h28M5 20V9a11 11 0 0 1 22 0v11M10 20v-8a6 6 0 0 1 12 0v8" /></svg></span>
        <span>Gyaansetu</span>
      </Link>
      <nav aria-label="Main navigation" className="main-nav">
        <NavLink to="/" end>{t('home')}</NavLink>
        <NavLink to="/about">{t('about')}</NavLink>
        <NavLink to="/download">{t('download')}</NavLink>
        {auth.token && <NavLink to="/dashboard">{t('dashboard')}</NavLink>}
      </nav>
      <div className="header-actions">
        <label className="language-label" htmlFor="site-language">Language / भाषा</label>
        <select id="site-language" className="language-select" value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="en-IN">English (India)</option>
          <option value="hi-IN">हिन्दी</option>
        </select>
        {auth.token ? (
          <button className="text-button" type="button" onClick={auth.logout}>Log out</button>
        ) : (
          <><NavLink className="text-button hide-small" to="/login">{t('login')}</NavLink><ButtonLink to="/signup">{t('signup')}</ButtonLink></>
        )}
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <Link to="/" className="brand">
        <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 24"><path d="M2 21h28M5 20V9a11 11 0 0 1 22 0v11M10 20v-8a6 6 0 0 1 12 0v8" /></svg></span>
        <span className="brand-copy"><span>Gyaansetu</span><span className="brand-hindi" lang="hi">ज्ञानसेतु</span></span>
      </Link>
      <p>Gyaansetu is an independent accessibility tool and is not affiliated with Physics Wallah, Unacademy or YouTube.</p>
      <nav aria-label="Footer navigation"><Link to="/privacy">Privacy</Link><Link to="/about">About</Link><Link to="/download">Extension</Link></nav>
    </footer>
  );
}

function Layout() {
  const auth = useAuth();

  return (
    <LanguageContext.Provider value={auth.language}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AmbientEffects />
      <CursorAccent />
      <MagneticPills />
      <div className="app-frame">
        <Header />
        <main id="main-content"><Outlet /></main>
        <Footer />
      </div>
      <RevealObserver />
    </LanguageContext.Provider>
  );
}

function RequireAuth() {
  const { token } = useAuth();
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function Eyebrow({ children }) {
  return <p className="eyebrow">{children}</p>;
}

function Home() {
  const language = useContext(LanguageContext);
  return (
    <>
      <section className="hero section-wrap">
        <div className="hero-copy">
          <Eyebrow>ACCESSIBILITY THAT MOVES WITH YOU · सबके लिए सीखना</Eyebrow>
          {/* All Hindi copy needs review by a native speaker. */}
          <h1>{language === 'hi-IN' ? 'ज्ञान हर किसी तक — हम बनाते हैं सेतु।' : <>Knowledge should reach everyone.<br /><span className="gradient-text">We build the bridge.</span></>}</h1>
          <p className="hero-lede">Gyaansetu reshapes YouTube, Physics Wallah and Unacademy lectures around how you see, hear, read and move. Set it up once, learn anywhere.</p>
          <div className="hero-actions">
            <ButtonLink to="/download">Download extension</ButtonLink>
            <ButtonLink to="/signup" secondary>Create account</ButtonLink>
          </div>
          <p className="microcopy">Built with students, for students across India.</p>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="preview-card glass-card">
            <div className="preview-top"><span className="sample-label">SAMPLE</span> YOUR LEARNING PROFILE <span className="preview-version">v 01</span></div>
            <div className="preview-avatar" aria-hidden="true">अ</div>
            <p className="preview-title">Learning, your way</p>
            <p className="preview-subtitle">Your preferences travel with you.</p>
            <div className="preview-setting"><span aria-hidden="true">◐</span> Night contrast <span className="setting-on">ON</span></div>
            <div className="preview-setting"><span aria-hidden="true">Aa</span> Font size <span>110%</span></div>
            <div className="preview-setting"><span aria-hidden="true">CC</span> Captions <span className="setting-on">ON</span></div>
            <div className="preview-platforms"><span>YT</span><span>PW</span><span>UA</span><small>3 platforms connected</small></div>
          </div>
          <span className="floating-note note-top">Designed around you <span aria-hidden="true">✦</span></span>
          <span className="floating-note note-bottom"><span className="status-dot" /> Preferences synced</span>
        </div>
      </section>
      <section className="trust-strip" aria-label="Supported learning platforms">
        <span>MADE FOR THE PLACES YOU LEARN</span><strong>YouTube</strong><strong>Physics Wallah</strong><strong>unacademy</strong>
      </section>
      <section className="section-wrap section-block">
        <div className="section-heading" data-reveal>
          <Eyebrow>YOUR SPACE, YOUR SETTINGS</Eyebrow>
          <h2>Small changes.<br /><span className="gradient-text">A big difference.</span></h2>
          <p>Tools that adapt to you, so you can focus on what matters: learning.</p>
        </div>
        <div className="feature-grid">
          {[
            ['◐', 'See your way', 'High contrast, adjustable text, and comfortable reading styles.'],
            ['CC', 'Hear your way', 'Captions and visual cues help keep every lesson within reach.'],
            ['◎', 'Focus your way', 'Reduce distractions and make controls easier to use.']
          ].map(([icon, title, description]) => <article key={title} className="glass-card feature-card" data-reveal><span className="feature-icon" aria-hidden="true">{icon}</span><h3>{title}</h3><p>{description}</p></article>)}
        </div>
      </section>
      <section className="section-wrap callout glass-card" data-reveal>
        <div><Eyebrow>START WITH WHAT WORKS FOR YOU</Eyebrow><h2>Ready to make space<br />for your way of learning?</h2></div>
        <ButtonLink to="/signup">Create your free account <span aria-hidden="true">↗</span></ButtonLink>
      </section>
    </>
  );
}

function About() {
  return (
    <section className="section-wrap content-page">
      <Eyebrow>WHY GYAANSETU</Eyebrow>
      <h1>Every learner deserves<br /><span className="gradient-text">a fair chance to focus.</span></h1>
      <p className="page-lede">Gyaansetu is a student-first accessibility companion for the video lessons millions of students in India already use.</p>
      <div className="feature-grid">
        <article className="glass-card feature-card"><span className="feature-icon">01</span><h2>Set it once</h2><p>Choose the visual, hearing, cognitive or motor supports that make learning more comfortable for you.</p></article>
        <article className="glass-card feature-card"><span className="feature-icon">02</span><h2>Take it with you</h2><p>Your preferences sync from the Gyaansetu dashboard to the browser extension on supported learning platforms.</p></article>
        <article className="glass-card feature-card"><span className="feature-icon">03</span><h2>Stay in control</h2><p>Change or remove settings whenever you want. Your needs belong to you.</p></article>
      </div>
      <div className="glass-card content-callout"><h2>सभी के लिए सीखने का एक बेहतर अनुभव।</h2><p>Gyaansetu is a local-first demo designed for Indian students, with English (India) and Hindi speech support.</p></div>
    </section>
  );
}

function Download() {
  return (
    <section className="section-wrap content-page">
      <Eyebrow>GYAANSETU FOR YOUR BROWSER</Eyebrow>
      <h1>Your preferences,<br /><span className="gradient-text">right where you learn.</span></h1>
      <p className="page-lede">Get the Chrome / Edge extension and bring your settings to YouTube, Physics Wallah and Unacademy.</p>
      <div className="download-actions">
        <a className="pill-button" href="/gyaansetu-extension.zip" download>Download Gyaansetu extension ZIP <span aria-hidden="true">↓</span></a>
        <a className="pill-button secondary" href="https://chromewebstore.google.com/search/Gyaansetu" target="_blank" rel="noreferrer">Search Chrome Web Store <span aria-hidden="true">↗</span></a>
      </div>
      <div className="glass-card install-card">
        <h2>Install manually in Chrome or Edge</h2>
        <ol className="steps-list">
          <li><span>1</span><div><strong>Download and unzip</strong><p>Save the Gyaansetu ZIP, then extract it to a folder you can find again.</p></div></li>
          <li><span>2</span><div><strong>Open extensions</strong><p>Visit <code>chrome://extensions</code> in Chrome (or <code>edge://extensions</code> in Edge).</p></div></li>
          <li><span>3</span><div><strong>Enable Developer mode</strong><p>Turn on the Developer mode toggle in the extensions page.</p></div></li>
          <li><span>4</span><div><strong>Load unpacked</strong><p>Select “Load unpacked” and choose the extracted <code>gyaansetu-extension</code> folder.</p></div></li>
          <li><span>5</span><div><strong>Pin Gyaansetu</strong><p>Pin the extension to your toolbar and log in using your website account.</p></div></li>
        </ol>
      </div>
      <div className="two-column">
        <div className="shortcut-tables">
          <article className="glass-card">
            <h2>Keyboard shortcuts (English)</h2>
            <table className="shortcut-table">
              <thead><tr><th>Action</th><th>Key</th></tr></thead>
              <tbody>
                <tr><td>Focus mode</td><td><kbd>F</kbd> (backup Alt+Shift+F)</td></tr>
                <tr><td>Voice commands</td><td><kbd>G</kbd> (backup Alt+Shift+G)</td></tr>
                <tr><td>Read Screen; press again to stop</td><td><kbd>H</kbd> (backup Alt+Shift+H)</td></tr>
                <tr><td>Show shortcut list</td><td><kbd>?</kbd> (Shift+/)</td></tr>
                <tr><td>Stop speech and close panels</td><td><kbd>Esc</kbd></td></tr>
              </tbody>
            </table>
          </article>
          <article className="glass-card" lang="hi">
            <h2>कीबोर्ड शॉर्टकट (हिन्दी)</h2>
            <table className="shortcut-table">
              <thead><tr><th>कार्य</th><th>कुंजी</th></tr></thead>
              <tbody>
                <tr><td>फ़ोकस मोड</td><td><kbd>F</kbd> (बैकअप Alt+Shift+F)</td></tr>
                <tr><td>वॉइस कमांड</td><td><kbd>G</kbd> (बैकअप Alt+Shift+G)</td></tr>
                <tr><td>स्क्रीन पढ़ें; रोकने के लिए फिर दबाएँ</td><td><kbd>H</kbd> (बैकअप Alt+Shift+H)</td></tr>
                <tr><td>शॉर्टकट सूची दिखाएँ</td><td><kbd>?</kbd> (Shift+/)</td></tr>
                <tr><td>बोलना रोकें और पैनल बंद करें</td><td><kbd>Esc</kbd></td></tr>
              </tbody>
            </table>
          </article>
          <p className="hint">Single-key shortcuts are on by default and can be changed in the extension popup. Chrome keeps previously assigned shortcuts after updates; reassign them at <code>chrome://extensions/shortcuts</code>.</p>
        </div>
        <article className="glass-card">
          <h2>Troubleshooting</h2>
          <details><summary>Settings are not syncing</summary><p>Check that the local API is running, then open the extension popup and choose “Sync now”.</p></details>
          <details><summary>The extension does not appear on a page</summary><p>Reload the learning platform tab after installing or updating the extension. It works on YouTube, Physics Wallah and Unacademy.</p></details>
          <details><summary>Shortcuts do not respond</summary><p>Check the single-key setting in the extension popup. You can also open <code>chrome://extensions/shortcuts</code>; Chrome keeps previously assigned shortcuts after updates, so reassign the Alt+Shift backups there.</p></details>
        </article>
      </div>
      <p className="hint">For this local build, start the API and website on your laptop before signing in.</p>
    </section>
  );
}

function AuthCard({ title, subtitle, children }) {
  return <section className="auth-section"><div className="glass-card form-card"><Eyebrow>GYAANSETU ACCOUNT</Eyebrow><h1>{title}</h1><p>{subtitle}</p>{children}</div></section>;
}

function Signup() {
  const { setToken } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '', consent: false });
  const [error, setError] = useState('');
  const [fields, setFields] = useState([]);
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    setFields([]);
    setBusy(true);
    try {
      const result = await api('/auth/signup', { method: 'POST', body: values });
      setToken(result.token);
      navigate('/onboarding');
    } catch (requestError) {
      setError(requestError.message);
      setFields(requestError.fields || []);
    } finally {
      setBusy(false);
    }
  }
  const update = (field) => (event) => setValues({ ...values, [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value });
  return (
    <AuthCard title="Create your account" subtitle="Start with a few details. You choose what to share.">
      <form className="form-stack" onSubmit={submit} noValidate>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Field label="Name" id="signup-name" value={values.name} onChange={update('name')} error={fieldError({ fields }, 'name')} autoComplete="name" required />
        <Field label="Email" id="signup-email" type="email" value={values.email} onChange={update('email')} error={fieldError({ fields }, 'email')} autoComplete="email" required />
        <Field label="Password" id="signup-password" type="password" value={values.password} onChange={update('password')} error={fieldError({ fields }, 'password')} help="At least 8 characters." autoComplete="new-password" required />
        <Checkbox id="consent" checked={values.consent} onChange={update('consent')} error={fieldError({ fields }, 'consent')} label={<>I agree to the <Link to="/privacy">privacy notice</Link> and consent to this account storing my profile and accessibility preferences.</>} />
        <button className="pill-button full-button" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="form-foot">Already registered? <Link to="/login">Log in</Link></p>
    </AuthCard>
  );
}

function Login() {
  const { setToken } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api('/auth/login', { method: 'POST', body: values });
      setToken(result.token);
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthCard title="Welcome back" subtitle="Log in to your Gyaansetu profile.">
      <form className="form-stack" onSubmit={submit}>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Field label="Email" id="login-email" type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} autoComplete="email" required />
        <Field label="Password" id="login-password" type="password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} autoComplete="current-password" required />
        <button className="pill-button full-button" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="form-foot">New to Gyaansetu? <Link to="/signup">Create an account</Link></p>
    </AuthCard>
  );
}

function Field({ label, id, error, help, ...inputProps }) {
  const descriptionIds = [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{inputProps.required && <span aria-hidden="true"> *</span>}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={descriptionIds} {...inputProps} />
      {help && <span className="field-help" id={`${id}-help`}>{help}</span>}
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

function Checkbox({ id, checked, onChange, label, error }) {
  return <div className="checkbox-wrap"><label className="checkbox-label"><input id={id} type="checkbox" checked={checked} onChange={onChange} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} /><span>{label}</span></label>{error && <span className="field-error" id={`${id}-error`}>{error}</span>}</div>;
}

function Onboarding() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({ age: '', gender: '', targetExam: '', favoriteResources: ['YouTube'], disabilityTypes: [], customDisabilityDescription: '' });
  const [prefs, setPrefs] = useState(defaultPrefs);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const steps = ['About you', 'Academic goals', 'Accessibility needs', 'Your settings'];
  const update = (field) => (event) => setProfile({ ...profile, [field]: event.target.value });
  function toggleNeed(need) {
    setProfile((current) => {
      const currentNeeds = current.disabilityTypes;
      const next = currentNeeds.includes(need) ? currentNeeds.filter((item) => item !== need) : [...currentNeeds.filter((item) => item !== 'none'), need];
      return { ...current, disabilityTypes: next.includes('none') ? ['none'] : next };
    });
  }
  function toggleResource(resource) {
    setProfile((current) => ({
      ...current,
      favoriteResources: current.favoriteResources.includes(resource)
        ? current.favoriteResources.filter((item) => item !== resource)
        : [...current.favoriteResources, resource]
    }));
  }
  function next() {
    if (step === 2) setPrefs({ ...defaultPrefs, ...preferencePreset(profile.disabilityTypes) });
    setStep((current) => Math.min(3, current + 1));
  }
  function skipStep() {
    if (step === 2) setPrefs({ ...defaultPrefs, ...preferencePreset(profile.disabilityTypes) });
    if (step < 3) setStep((current) => current + 1);
    else finish();
  }
  async function finish() {
    setError('');
    setBusy(true);
    try {
      const cleanProfile = { ...profile, age: profile.age ? Number(profile.age) : null, onboardingCompleted: true };
      await api('/user/profile', { token, method: 'PATCH', body: cleanProfile });
      await api('/user/preferences', { token, method: 'PUT', body: prefs });
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="section-wrap onboarding-page">
      <Eyebrow>YOUR PROFILE · YOUR PACE</Eyebrow>
      <h1>Let’s set up <span className="gradient-text">your space.</span></h1>
      <p className="page-lede">Every step is optional. Skip anything you would rather not answer.</p>
      <ol className="progress-steps" aria-label="Onboarding progress">
        {steps.map((label, index) => <li key={label} className={index === step ? 'current' : index < step ? 'complete' : ''} aria-current={index === step ? 'step' : undefined}><span>{index < step ? '✓' : index + 1}</span><span className="progress-label">{label}</span></li>)}
      </ol>
      <div className="glass-card onboarding-card">
        {error && <p role="alert" className="form-error">{error}</p>}
        {step === 0 && <div className="form-stack"><h2>About you</h2><Field id="onboard-age" label="Age (optional)" type="number" min="5" max="120" value={profile.age} onChange={update('age')} /><div className="field"><label htmlFor="onboard-gender">Gender (optional)</label><select id="onboard-gender" value={profile.gender} onChange={update('gender')}><option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Self-describe</option></select></div></div>}
        {step === 1 && <div className="form-stack"><h2>Academic goals</h2><Field id="target-exam" label="Target exam (optional)" placeholder="e.g. JEE, NEET, UPSC" value={profile.targetExam} onChange={update('targetExam')} /><fieldset className="choice-fieldset"><legend>Learning platforms you use</legend><div className="choice-grid">{['YouTube', 'Physics Wallah', 'Unacademy'].map((resource) => <Checkbox key={resource} id={`resource-${resource}`} checked={profile.favoriteResources.includes(resource)} onChange={() => toggleResource(resource)} label={resource} />)}</div></fieldset></div>}
        {step === 2 && <div className="form-stack"><h2>Accessibility needs</h2><p className="hint">Select all the supports you would like to try. You can change them later.</p><fieldset className="choice-fieldset"><legend>What would make learning easier for you?</legend><div className="needs-grid">{needs.map(([id, label, description]) => <label key={id} className={`need-option ${profile.disabilityTypes.includes(id) ? 'selected' : ''}`}><input type="checkbox" checked={profile.disabilityTypes.includes(id)} onChange={() => toggleNeed(id)} /><span className="need-copy"><strong>{label}</strong><small>{description}</small></span></label>)}</div></fieldset><Field id="custom-need" label="Anything else you want us to know? (optional)" value={profile.customDisabilityDescription} onChange={update('customDisabilityDescription')} maxLength={500} /></div>}
        {step === 3 && <div className="form-stack"><h2>Your starter settings</h2><p className="hint">Here’s a live preview based on what you selected. Adjust anything before saving.</p><div className="settings-preview" style={{ fontSize: `${Math.min(Number(prefs.fontScale) || 100, 150) / 100}rem` }}><strong>Preview · A lesson made more comfortable</strong><p>Clear text, comfortable contrast, and controls that match the way you learn.</p><p lang="hi">सीखने का एक आरामदायक तरीका।</p><div className="preview-tags">{Object.entries(prefs).filter(([, value]) => value === true || value === 'high-contrast' || value === 'lexend' || value === 150).map(([key]) => <span key={key}>{key.replace(/([A-Z])/g, ' $1')}</span>)}</div></div><div className="field"><label htmlFor="preview-theme">Contrast theme</label><select id="preview-theme" value={prefs.theme} onChange={(event) => setPrefs({ ...prefs, theme: event.target.value })}><option value="default">Standard</option><option value="high-contrast">High contrast</option><option value="yellow-on-black">Yellow on black</option></select></div><div className="field"><label htmlFor="preview-scale">Text size: {prefs.fontScale}%</label><input id="preview-scale" type="range" min="100" max="250" step="10" value={prefs.fontScale} onChange={(event) => setPrefs({ ...prefs, fontScale: Number(event.target.value) })} /></div><div className="field"><label htmlFor="preview-font">Reading font</label><select id="preview-font" value={prefs.fontStyle} onChange={(event) => setPrefs({ ...prefs, fontStyle: event.target.value })}><option value="system">System</option><option value="lexend">Lexend</option><option value="opendyslexic">OpenDyslexic</option></select></div></div>}
        <div className="onboarding-actions"><button className="text-button" type="button" onClick={skipStep}>Skip this step</button><div>{step > 0 && <button className="pill-button secondary" type="button" onClick={() => setStep(step - 1)}>Back</button>}{step < 3 ? <button className="pill-button" type="button" onClick={next}>Continue <span aria-hidden="true">→</span></button> : <button className="pill-button" type="button" onClick={finish} disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>}</div></div>
      </div>
    </section>
  );
}

function Dashboard() {
  const { token, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [prefs, setPrefs] = useState(defaultPrefs);
  const [sessions, setSessions] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  async function load() {
    try {
      const [profileData, sessionData] = await Promise.all([
        api('/user/profile', { token }),
        api('/user/sessions', { token })
      ]);
      setProfile(profileData);
      setPrefs({ ...defaultPrefs, ...profileData.accessibilityPreferences });
      setSessions(sessionData.sessions);
      if (!profileData.onboardingCompleted) return;
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  useEffect(() => { load(); }, [token]);
  const changePref = (key, value) => setPrefs((current) => ({ ...current, [key]: value }));
  async function savePreferences() {
    setSaving(true);
    setError('');
    try {
      const result = await api('/user/preferences', { token, method: 'PUT', body: prefs });
      setPrefs(result.accessibilityPreferences);
      setProfile({ ...profile, preferencesVersion: result.preferencesVersion });
      setNotice('Your preferences are saved. Open the extension and choose Sync now to apply them.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }
  async function updateProfile(event) {
    event.preventDefault();
    setError('');
    try {
      const result = await api('/user/profile', {
        token, method: 'PATCH', body: {
          name: profile.name,
          age: profile.age ? Number(profile.age) : null,
          gender: profile.gender || null,
          targetExam: profile.targetExam || null,
          favoriteResources: profile.favoriteResources,
          disabilityTypes: profile.disabilityTypes,
          customDisabilityDescription: profile.customDisabilityDescription
        }
      });
      setProfile(result);
      setNotice('Your profile has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  async function disconnect(sid) {
    try {
      await api(`/user/sessions/${encodeURIComponent(sid)}`, { token, method: 'DELETE' });
      setSessions((current) => current.filter((session) => session.sid !== sid));
      setNotice('The extension session was disconnected.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  async function exportData() {
    try {
      const data = await api('/user/export', { token });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'accessibleed-data-export.json';
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice('Your data export has been downloaded.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  async function deleteAccount(event) {
    event.preventDefault();
    try {
      await api('/user', { token, method: 'DELETE', body: { password: deletePassword } });
      logout();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (!profile) return <section className="section-wrap content-page"><p role="status">{error || 'Loading your profile…'}</p></section>;
  const resources = ['YouTube', 'Physics Wallah', 'Unacademy'];
  return (
    <section className="section-wrap dashboard-page">
      <Eyebrow>YOUR GYAANSETU SPACE</Eyebrow>
      <div className="dashboard-heading"><div><h1>Welcome, <span className="gradient-text">{profile.name}</span></h1><p>Make this space work for you.</p></div><span className="version-chip">Preference version {profile.preferencesVersion}</span></div>
      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dashboard-grid">
        <section className="glass-card dashboard-card">
          <h2>Your profile</h2>
          <form className="form-stack" onSubmit={updateProfile}>
            <Field id="profile-name" label="Name" value={profile.name || ''} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
            <Field id="profile-age" label="Age" type="number" min="5" max="120" value={profile.age || ''} onChange={(event) => setProfile({ ...profile, age: event.target.value })} />
            <div className="field"><label htmlFor="profile-gender">Gender</label><select id="profile-gender" value={profile.gender || ''} onChange={(event) => setProfile({ ...profile, gender: event.target.value })}><option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Self-describe</option></select></div>
            <Field id="profile-exam" label="Target exam" value={profile.targetExam || ''} onChange={(event) => setProfile({ ...profile, targetExam: event.target.value })} />
            <fieldset className="choice-fieldset"><legend>Favorite learning resources</legend>{resources.map((resource) => <Checkbox key={resource} id={`profile-${resource}`} label={resource} checked={(profile.favoriteResources || []).includes(resource)} onChange={() => setProfile({ ...profile, favoriteResources: (profile.favoriteResources || []).includes(resource) ? profile.favoriteResources.filter((item) => item !== resource) : [...(profile.favoriteResources || []), resource] })} />)}</fieldset>
            <fieldset className="choice-fieldset"><legend>Accessibility needs</legend>{needs.map(([key, label]) => <Checkbox key={key} id={`profile-need-${key}`} label={label} checked={(profile.disabilityTypes || []).includes(key)} onChange={() => setProfile({ ...profile, disabilityTypes: (profile.disabilityTypes || []).includes(key) ? profile.disabilityTypes.filter((item) => item !== key) : key === 'none' ? ['none'] : [...(profile.disabilityTypes || []).filter((item) => item !== 'none'), key] })} />)}</fieldset>
            <Field id="profile-custom-disability" label="Additional accessibility note" value={profile.customDisabilityDescription || ''} onChange={(event) => setProfile({ ...profile, customDisabilityDescription: event.target.value })} maxLength={500} />
            <button className="pill-button" type="submit">Save profile</button>
          </form>
        </section>
        <section className="glass-card dashboard-card preference-card">
          <h2>Accessibility preferences</h2>
          <p className="hint">Preview your changes as you make them.</p>
          <div className="settings-preview" style={{ fontSize: `${Math.min(Number(prefs.fontScale) || 100, 150) / 100}rem` }} data-theme={prefs.theme}>
            <strong>Lesson preview</strong><p>Accessible learning, shaped around your preferences.</p><p lang="hi">सीखना, आपकी पसंद के अनुसार।</p>
          </div>
          <div className="preference-fields">
            <div className="field"><label htmlFor="pref-theme">Contrast theme</label><select id="pref-theme" value={prefs.theme} onChange={(event) => changePref('theme', event.target.value)}><option value="default">Standard</option><option value="high-contrast">High contrast</option><option value="yellow-on-black">Yellow on black</option></select></div>
            <div className="field"><label htmlFor="pref-font">Font style</label><select id="pref-font" value={prefs.fontStyle} onChange={(event) => changePref('fontStyle', event.target.value)}><option value="system">System</option><option value="lexend">Lexend</option><option value="opendyslexic">OpenDyslexic</option></select></div>
            <RangeField id="pref-scale" label="Text size" value={prefs.fontScale} min={100} max={250} suffix="%" onChange={(value) => changePref('fontScale', value)} />
            <RangeField id="pref-speed" label="Speech speed" value={prefs.ttsSpeed} min={0.5} max={3} step={0.1} suffix="×" onChange={(value) => changePref('ttsSpeed', value)} />
            <div className="field"><label htmlFor="pref-lang">Speech language</label><select id="pref-lang" value={prefs.speechLang} onChange={(event) => changePref('speechLang', event.target.value)}><option value="en-IN">English (India)</option><option value="hi-IN">हिन्दी</option><option value="en-US">English (US)</option></select></div>
          </div>
          <div className="toggle-grid">
            {[
              ['focusModeEnabled', 'Focus mode'],
              ['controlBarEnabled', 'Accessible control bar'],
              ['captionsEnabled', 'Captions'],
              ['visualFlashesEnabled', 'Visual sound alerts']
            ].map(([key, label]) => <Checkbox key={key} id={`pref-${key}`} label={label} checked={prefs[key]} onChange={(event) => changePref(key, event.target.checked)} />)}
          </div>
          <button className="pill-button" type="button" onClick={savePreferences} disabled={saving}>{saving ? 'Saving…' : 'Save preferences'}</button>
        </section>
        <section className="glass-card dashboard-card devices-card">
          <div className="card-heading-row"><div><h2>Connected devices</h2><p className="hint">Extension sessions signed into your account.</p></div><span className="device-count">{sessions.length}</span></div>
          {sessions.length ? <ul className="device-list">{sessions.map((session) => <li key={session.sid}><div className="device-icon" aria-hidden="true">⌘</div><div className="device-info"><strong>{session.deviceLabel}</strong><small>Last synced: {session.lastSyncedAt ? new Date(session.lastSyncedAt).toLocaleString() : 'Not synced yet'}</small></div><button className="small-outline-button" type="button" onClick={() => disconnect(session.sid)}>Disconnect</button></li>)}</ul> : <p className="empty-state">No connected extension devices yet. Log in from the extension popup to connect one.</p>}
          <ButtonLink to="/download" secondary>Get the extension</ButtonLink>
        </section>
        <section className="glass-card dashboard-card data-card">
          <h2>Your data</h2><p>Take a copy of your profile or permanently remove your account.</p>
          <div className="data-actions"><button className="pill-button secondary" type="button" onClick={exportData}>Export my data</button><button className="danger-button" type="button" onClick={() => setShowDelete((value) => !value)}>Delete account</button></div>
          {showDelete && <form className="delete-form" onSubmit={deleteAccount}><p>This permanently deletes your account and disconnects all extension sessions.</p><Field id="delete-password" label="Confirm with your password" type="password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required autoComplete="current-password" /><button className="danger-button" type="submit">Permanently delete account</button></form>}
        </section>
      </div>
    </section>
  );
}

function RangeField({ id, label, value, min, max, step = 1, suffix, onChange }) {
  return <div className="field"><label htmlFor={id}>{label}: <output htmlFor={id}>{value}{suffix}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></div>;
}

function Privacy() {
  return (
    <section className="section-wrap content-page">
      <Eyebrow>YOUR DATA, YOUR CHOICE</Eyebrow><h1>Privacy, <span className="gradient-text">in plain language.</span></h1>
      <div className="glass-card legal-copy">
        <h2>What this service stores</h2><p>Your account profile, accessibility preferences and connected extension sessions are stored in the MongoDB database configured for the server. Your deployment controls database access and data retention.</p>
        <h2>Your control</h2><p>You can export your profile from the dashboard, disconnect an extension session, or delete your account. Consent is requested during signup.</p>
        <h2>AI frame reading</h2><p>The extension can send a captured frame to the local API when you use Read Screen. Without a configured vision provider, the API returns a labelled demo response. API keys belong only in the server environment and are never included in the website.</p>
        <h2>Local development</h2><p>This project is a local demo and is not a substitute for a production privacy notice, data retention policy or security review.</p>
      </div>
    </section>
  );
}

function NotFound() {
  return <section className="section-wrap content-page"><Eyebrow>404 · NOT FOUND</Eyebrow><h1>This page took <span className="gradient-text">a different path.</span></h1><p className="page-lede">Let’s get you back to the learning space.</p><ButtonLink to="/">Go home</ButtonLink></section>;
}

export default function App() {
  const [token, setTokenState] = useState(() => localStorage.getItem('aed-token') || '');
  const [language, setLanguage] = useState(() => localStorage.getItem('aed-language') || 'en-IN');
  useEffect(() => {
    localStorage.setItem('aed-language', language);
    document.documentElement.lang = language;
  }, [language]);
  const setToken = (value) => {
    if (value) localStorage.setItem('aed-token', value);
    else localStorage.removeItem('aed-token');
    setTokenState(value || '');
  };
  const value = useMemo(() => ({ token, setToken, logout: () => setToken(''), language, setLanguage }), [token, language]);
  return (
    <AuthContext.Provider value={value}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="download" element={<Download />} />
          <Route path="signup" element={<Signup />} />
          <Route path="login" element={<Login />} />
          <Route path="privacy" element={<Privacy />} />
          <Route element={<RequireAuth />}>
            <Route path="onboarding" element={<Onboarding />} />
            <Route path="dashboard" element={<Dashboard />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthContext.Provider>
  );
}
