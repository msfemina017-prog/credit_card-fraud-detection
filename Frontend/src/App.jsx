import { useCallback, useEffect, useState } from "react";
import "./App.css";
import { apiRequest } from "./api.js";
import AdminDashboard from "./AdminDashboard.jsx";

const API_BASE = import.meta.env.VITE_API_BASE || "";
const emptyStats = {
  total_transactions: 0,
  fraud_transactions: 0,
  legitimate_transactions: 0,
  total_amount: 0,
  fraud_rate: 0,
  daily: [],
};

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function fetchDashboardData() {
  const [stats, history] = await Promise.all([
    apiRequest("/stats/"),
    apiRequest("/transactions/"),
  ]);
  return { stats, transactions: history.transactions };
}

function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M12 3 19 6v5.2c0 4.4-2.8 7.7-7 9.8-4.2-2.1-7-5.4-7-9.8V6l7-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      </span>
      {!compact && (
        <span className="brand-copy">
          <strong>Sentinel</strong>
          <small>FRAUD ANALYTICS</small>
        </span>
      )}
    </div>
  );
}

function ThemeToggle({ theme, onToggle, compact = false }) {
  return (
    <button
      className={`theme-toggle ${compact ? "theme-toggle-compact" : ""}`}
      onClick={onToggle}
      type="button"
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    >
      <span aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span>
      {!compact && <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>}
    </button>
  );
}

function AuthScreen({ theme, onToggleTheme, onAuthenticated, adminMode = false }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await apiRequest(
        isRegister ? "/auth/register/" : adminMode ? "/auth/admin-login/" : "/auth/login/",
        {
          method: "POST",
          body: { username, password, ...(isRegister ? { email } : {}) },
        },
      );
      onAuthenticated(user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <Brand />
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
      <section className="auth-layout">
        <div className="auth-story">
          <span className="eyebrow"><span className="status-dot" /> TRUSTED TRANSACTION INTELLIGENCE</span>
          <h1>Confidence in every transaction.</h1>
          <p>
            A clearer view of payment risk, powered by machine learning and built
            for thoughtful decisions.
          </p>
          <div className="story-foot">
            <div className="story-avatars" aria-hidden="true"><i>S</i><i>A</i><i>+</i></div>
            <span>Secure workspace for your fraud analysis</span>
          </div>
          <div className="auth-orbit auth-orbit-one" />
          <div className="auth-orbit auth-orbit-two" />
          <div className="auth-shield" aria-hidden="true">
            <Brand compact />
            <span className="shield-spark">✦</span>
          </div>
        </div>
        <div className="auth-panel-wrap">
          <div className="auth-panel">
            <div className="auth-panel-heading">
              <span className="eyebrow">{isRegister ? "GET STARTED" : adminMode ? "ADMINISTRATOR ACCESS" : "WELCOME BACK"}</span>
              <h2>{isRegister ? "Create your account" : adminMode ? "Admin sign in" : "Sign in to Sentinel"}</h2>
              <p>{isRegister ? "Set up your secure analysis workspace." : adminMode ? "Use your Django staff account to access the control center." : "Your fraud monitoring workspace is ready."}</p>
            </div>
            <form onSubmit={handleSubmit} className="auth-form">
              <label htmlFor="username">Username</label>
              <input
                autoComplete="username"
                id="username"
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Your username"
                required
                value={username}
              />
              {isRegister && (
                <>
                  <label htmlFor="email">Email address</label>
                  <input
                    autoComplete="email"
                    id="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />
                </>
              )}
              <label htmlFor="password">Password</label>
              <input
                autoComplete={isRegister ? "new-password" : "current-password"}
                id="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                required
                type="password"
                value={password}
              />
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="button button-primary auth-submit" disabled={busy} type="submit">
                {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
                <span aria-hidden="true">→</span>
              </button>
            </form>
            {!adminMode ? (
              <p className="auth-switch">
                {isRegister ? "Already have an account?" : "New to Sentinel?"}{" "}
                <button
                  onClick={() => {
                    setMode(isRegister ? "login" : "register");
                    setError("");
                  }}
                  type="button"
                >
                  {isRegister ? "Sign in" : "Create an account"}
                </button>
              </p>
            ) : <p className="auth-switch"><a href="/">← Return to analyst sign in</a></p>}
            {!adminMode && mode === "login" && <p className="auth-switch admin-entry"><a href="/admin">Administrator? Sign in here</a></p>}
            <div className="secure-note"><span>◇</span> Protected with secure, encrypted sessions</div>
          </div>
        </div>
      </section>
      <footer className="auth-footer">SENTINEL FRAUD ANALYTICS <span>•</span> BUILT FOR RESPONSIBLE RISK REVIEW</footer>
    </main>
  );
}

function StatCard({ label, value, note, icon, tone }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`} aria-hidden="true">{icon}</div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  );
}

function ActivityChart({ daily }) {
  const values = daily.map((item) => item.count);
  const peak = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = 20 + (index * 460) / Math.max(1, values.length - 1);
    const y = 110 - (value / peak) * 82;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="activity-chart">
      <svg viewBox="0 0 500 145" role="img" aria-label="Transactions for the last seven days">
        {[28, 69, 110].map((y) => <line key={y} x1="20" x2="480" y1={y} y2={y} className="chart-gridline" />)}
        <polyline points={points} className="chart-line" />
        {values.map((value, index) => {
          const x = 20 + (index * 460) / Math.max(1, values.length - 1);
          const y = 110 - (value / peak) * 82;
          return <circle key={daily[index].date} cx={x} cy={y} r="4" className="chart-point"><title>{value} transactions</title></circle>;
        })}
      </svg>
      <div className="chart-dates">
        {daily.map((item) => (
          <span key={item.date}>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${item.date}T12:00:00`))}</span>
        ))}
      </div>
    </div>
  );
}

function Overview({ stats, transactions, error, onNavigate }) {
  const total = stats.total_transactions || 0;
  const fraudShare = total ? (stats.fraud_transactions / total) * 100 : 0;
  const recent = transactions.slice(0, 5);

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">OVERVIEW</span>
          <h1>Your risk, at a glance.</h1>
          <p>Monitor predictions and keep a close eye on unusual activity.</p>
        </div>
        <button className="button button-primary" onClick={() => onNavigate("predict")} type="button">
          <span aria-hidden="true">＋</span> Analyze transaction
        </button>
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <section className="stats-grid" aria-label="Transaction statistics">
        <StatCard label="Transactions analyzed" value={total.toLocaleString()} note="Across your workspace" icon="↗" tone="blue" />
        <StatCard label="Flagged as fraud" value={(stats.fraud_transactions || 0).toLocaleString()} note={`${stats.fraud_rate || 0}% of all predictions`} icon="!" tone="purple" />
        <StatCard label="Legitimate transactions" value={(stats.legitimate_transactions || 0).toLocaleString()} note="Cleared by the model" icon="✓" tone="green" />
        <StatCard label="Total transaction value" value={formatCurrency(stats.total_amount)} note="Amount analyzed" icon="$" tone="amber" />
      </section>
      <section className="overview-grid">
        <article className="surface-card activity-card">
          <div className="card-heading">
            <div><h2>Transaction activity</h2><p>Predictions over the last 7 days</p></div>
            <span className="chart-legend"><i /> Analyzed</span>
          </div>
          {stats.daily?.length ? <ActivityChart daily={stats.daily} /> : <div className="chart-empty">Activity will appear here after your first analysis.</div>}
        </article>
        <article className="surface-card distribution-card">
          <div className="card-heading"><div><h2>Prediction breakdown</h2><p>Results across your transactions</p></div></div>
          <div className="donut-wrap">
            <div className="donut-chart" style={{ "--fraud-share": `${fraudShare}%` }}>
              <div><strong>{total}</strong><span>analyzed</span></div>
            </div>
            <div className="donut-legend">
              <span><i className="legend-fraud" /> Flagged <strong>{stats.fraud_transactions || 0}</strong></span>
              <span><i className="legend-clear" /> Cleared <strong>{stats.legitimate_transactions || 0}</strong></span>
            </div>
          </div>
        </article>
      </section>
      <section className="surface-card recent-card">
        <div className="card-heading recent-heading">
          <div><h2>Recent predictions</h2><p>Your latest transaction checks</p></div>
          <button className="text-button" onClick={() => onNavigate("transactions")} type="button">View history <span>→</span></button>
        </div>
        {recent.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>TRANSACTION</th><th>AMOUNT</th><th>TIME VALUE</th><th>RESULT</th><th>DATE</th></tr></thead>
              <tbody>{recent.map((item) => <TransactionRow key={item.id} item={item} />)}</tbody>
            </table>
          </div>
        ) : <div className="empty-state"><span className="empty-icon">⌁</span><strong>No transactions yet</strong><p>Run a prediction to start building your activity overview.</p></div>}
      </section>
      <div className="dashboard-footnote"><span className="info-icon">i</span> Predictions are model outputs for educational review and should not be treated as financial advice.</div>
    </div>
  );
}

function TransactionRow({ item }) {
  return (
    <tr>
      <td><span className="transaction-id">TX-{String(item.id).padStart(5, "0")}</span></td>
      <td className="amount-cell">{formatCurrency(item.amount)}</td>
      <td>{Number(item.time).toLocaleString()}</td>
      <td><span className={`result-badge ${item.prediction === 1 ? "badge-fraud" : "badge-clear"}`}><i />{item.result}</span></td>
      <td className="date-cell">{formatDate(item.created_at)}</td>
    </tr>
  );
}

function PredictionPage({ onSaved }) {
  const [amount, setAmount] = useState("");
  const [time, setTime] = useState("");
  const [features, setFeatures] = useState(Array(28).fill(""));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function updateFeature(index, value) {
    setFeatures((current) => current.map((feature, i) => (i === index ? value : feature)));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    if (amount === "" || time === "" || features.some((value) => value === "")) {
      setError("Enter the transaction amount, time, and all 28 PCA features.");
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest("/predict/", {
        method: "POST",
        body: { features: [Number(time), ...features.map(Number), Number(amount)] },
      });
      setResult(data);
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><span className="eyebrow">NEW ANALYSIS</span><h1>Analyze a transaction.</h1><p>Enter the transaction data and let the trained model assess its risk.</p></div>
      </div>
      <div className="prediction-layout">
        <form className="surface-card prediction-form" onSubmit={handleSubmit}>
          <div className="card-heading"><div><h2>Transaction details</h2><p>All values are processed in the model&apos;s original feature order.</p></div><span className="required-note">30 inputs required</span></div>
          <div className="base-input-grid">
            <div className="field"><label htmlFor="amount">Transaction amount</label><div className="input-affix"><span>$</span><input id="amount" min="0" onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required step="any" type="number" value={amount} /></div></div>
            <div className="field"><label htmlFor="time">Transaction time</label><div className="input-affix"><span>◷</span><input id="time" min="0" onChange={(event) => setTime(event.target.value)} placeholder="Seconds from first transaction" required step="any" type="number" value={time} /></div></div>
          </div>
          <div className="feature-title"><div><h3>PCA input features</h3><p>Keep feature values in the original dataset order.</p></div><span>01 — 28</span></div>
          <div className="feature-grid">
            {features.map((value, index) => {
              const label = `PCA Feature ${String(index + 1).padStart(2, "0")}`;
              return (
                <div className="field feature-field" key={label}>
                  <label htmlFor={`feature-${index}`}>{label}</label>
                  <input
                    id={`feature-${index}`}
                    onChange={(event) => updateFeature(index, event.target.value)}
                    placeholder="0.000"
                    required
                    step="any"
                    type="number"
                    value={value}
                  />
                </div>
              );
            })}
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="button button-primary analyze-button" disabled={busy} type="submit">
            {busy ? <><span className="spinner" /> Analyzing transaction…</> : <><span aria-hidden="true">✦</span> Run fraud analysis</>}
          </button>
          {result && (
            <div className={`prediction-result ${result.prediction === 1 ? "prediction-fraud" : "prediction-clear"}`} role="status">
              <span className="prediction-result-icon">{result.prediction === 1 ? "!" : "✓"}</span>
              <div><strong>{result.result === "Fraud" ? "Potential fraud detected" : "No fraud detected"}</strong><p>Prediction saved to your transaction history.</p></div>
            </div>
          )}
        </form>
        <aside className="prediction-aside">
          <article className="surface-card model-card"><span className="model-icon">✦</span><span className="eyebrow">MODEL STATUS</span><h2>Ready to analyze</h2><p>Your saved Scikit-learn model evaluates each transaction using the original 30-feature dataset schema.</p><div className="model-status"><i /> Model connected</div></article>
          <article className="tip-card"><span>ⓘ</span><div><strong>About PCA features</strong><p>Feature labels are simplified for this interface. The backend preserves the dataset&apos;s original V1–V28 names and ordering for model inference.</p></div></article>
        </aside>
      </div>
    </div>
  );
}

function TransactionsPage({ transactions, error }) {
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Transaction history.</h1><p>Review your latest model predictions and transaction details.</p></div></div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <section className="surface-card history-card">
        <div className="card-heading"><div><h2>All transactions</h2><p>Showing up to the latest 100 checks</p></div><span className="history-count">{transactions.length} records</span></div>
        {transactions.length ? (
          <div className="table-scroll"><table><thead><tr><th>TRANSACTION</th><th>AMOUNT</th><th>TIME VALUE</th><th>RESULT</th><th>DATE</th></tr></thead><tbody>{transactions.map((item) => <TransactionRow key={item.id} item={item} />)}</tbody></table></div>
        ) : <div className="empty-state"><span className="empty-icon">⌁</span><strong>Your history is empty</strong><p>Completed fraud checks will appear here.</p></div>}
      </section>
      <div className="dashboard-footnote"><span className="info-icon">i</span> History is private to your account. Transaction feature vectors are retained for this project&apos;s demonstration and analysis.</div>
    </div>
  );
}

function ProfilePage({ user, onUserUpdated }) {
  const [form, setForm] = useState({
    email: user.email || "",
    first_name: user.first_name || "",
    last_name: user.last_name || "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { user: updatedUser } = await apiRequest("/auth/profile/", {
        method: "POST",
        body: form,
      });
      onUserUpdated(updatedUser);
      setMessage("Your profile has been updated.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow">ACCOUNT</span><h1>Your profile.</h1><p>Manage your account details and workspace preferences.</p></div></div>
      <section className="surface-card profile-card">
        <div className="profile-identity"><div className="profile-avatar">{user.username.slice(0, 1).toUpperCase()}</div><div><strong>{user.username}</strong><span>Sentinel analyst</span></div></div>
        <form className="profile-form" onSubmit={handleSubmit}>
          <div className="base-input-grid">
            <div className="field"><label htmlFor="profile-username">Username</label><input id="profile-username" disabled value={user.username} /></div>
            <div className="field"><label htmlFor="profile-email">Email address</label><input autoComplete="email" id="profile-email" name="email" onChange={updateField} required type="email" value={form.email} /></div>
            <div className="field"><label htmlFor="first-name">First name</label><input autoComplete="given-name" id="first-name" name="first_name" onChange={updateField} value={form.first_name} /></div>
            <div className="field"><label htmlFor="last-name">Last name</label><input autoComplete="family-name" id="last-name" name="last_name" onChange={updateField} value={form.last_name} /></div>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          {message && <div className="form-success" role="status">{message}</div>}
          <button className="button button-primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save profile"}</button>
        </form>
      </section>
      <div className="dashboard-footnote"><span className="info-icon">i</span> Your password is stored using Django&apos;s password hashing. It is never available to this profile form.</div>
    </div>
  );
}

const navigation = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "predict", label: "Fraud detection", icon: "⌁" },
  { id: "transactions", label: "Transactions", icon: "▤" },
];

function Workspace({ user, onSignOut, onUserUpdated, theme, onToggleTheme }) {
  const [page, setPage] = useState("overview");
  const [stats, setStats] = useState(emptyStats);
  const [transactions, setTransactions] = useState([]);
  const [loadError, setLoadError] = useState("");

  const refreshDashboard = useCallback(async () => {
    try {
      const { stats: nextStats, transactions: nextTransactions } = await fetchDashboardData();
      setStats(nextStats);
      setTransactions(nextTransactions);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then(({ stats: nextStats, transactions: nextTransactions }) => {
        if (active) {
          setStats(nextStats);
          setTransactions(nextTransactions);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Brand />
        <div className="nav-section-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              aria-current={page === item.id ? "page" : undefined}
              className={`nav-item ${page === item.id ? "nav-item-active" : ""}`}
              key={item.id}
              onClick={() => setPage(item.id)}
              type="button"
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
              {item.id === "transactions" && transactions.length > 0 && <span className="nav-count">{transactions.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className={`nav-item ${page === "profile" ? "nav-item-active" : ""}`} onClick={() => setPage("profile")} type="button"><span className="nav-icon">◎</span>Profile</button>
          <div className="sidebar-user">
            <div className="user-avatar">{user.username.slice(0, 1).toUpperCase()}</div>
            <div className="user-meta"><strong>{user.username}</strong><span>Analyst account</span></div>
            <button className="logout-button" onClick={onSignOut} title="Sign out" type="button" aria-label="Sign out">↗</button>
          </div>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{navigation.find((item) => item.id === page)?.label || "Profile"}</strong></div>
          <div className="topbar-actions"><span className="system-status"><i /> System operational</span><ThemeToggle compact theme={theme} onToggle={onToggleTheme} /><button className="topbar-avatar" onClick={() => setPage("profile")} type="button" aria-label="Open profile">{user.username.slice(0, 1).toUpperCase()}</button><button className="topbar-logout" onClick={onSignOut} type="button" aria-label="Sign out" title="Sign out">↗</button></div>
        </header>
        {page === "overview" && <Overview error={loadError} onNavigate={setPage} stats={stats} transactions={transactions} />}
        {page === "predict" && <PredictionPage onSaved={refreshDashboard} />}
        {page === "transactions" && <TransactionsPage error={loadError} transactions={transactions} />}
        {page === "profile" && <ProfilePage onUserUpdated={onUserUpdated} user={user} />}
      </main>
    </div>
  );
}

function App() {
  const adminRoute = window.location.pathname.replace(/\/+$/, "") === "/admin";
  const [theme, setTheme] = useState(() => localStorage.getItem("sentinel-theme") || "light");
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("sentinel-theme", theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        await fetch(`${API_BASE}/api/auth/csrf/`, { credentials: "include" });
        const { user: currentUser } = await apiRequest("/auth/me/");
        if (active) setUser(currentUser);
      } catch (error) {
        if (active && error.status !== 401) setSessionError(error.message);
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    checkSession();
    return () => { active = false; };
  }, []);

  function toggleTheme() {
    setTheme((current) => current === "dark" ? "light" : "dark");
  }

  async function signOut() {
    try {
      await apiRequest("/auth/logout/", { method: "POST", body: {} });
      setUser(null);
    } catch (error) {
      setSessionError(error.message);
    }
  }

  if (checkingSession) {
    return <main className="loading-screen"><Brand /><div className="loading-spinner" /><p>Securing your workspace…</p></main>;
  }
  if (adminRoute && user?.is_staff) {
    return <AdminDashboard onSignOut={signOut} theme={theme} onToggleTheme={toggleTheme} user={user} />;
  }
  if (user && !adminRoute) {
    return <Workspace onSignOut={signOut} onToggleTheme={toggleTheme} onUserUpdated={setUser} theme={theme} user={user} />;
  }
  return (
    <>
      {sessionError && <div className="session-notice" role="alert">{sessionError}</div>}
      <AuthScreen adminMode={adminRoute} onAuthenticated={setUser} onToggleTheme={toggleTheme} theme={theme} />
    </>
  );
}

export default App;
