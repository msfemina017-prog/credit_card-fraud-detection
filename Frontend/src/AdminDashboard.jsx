import { useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import "./AdminDashboard.css";

const adminNavigation = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "users", label: "User management", icon: "◎" },
  { id: "transactions", label: "Transactions", icon: "▤" },
  { id: "reports", label: "Fraud reports", icon: "◫" },
];

function currency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function shortDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function AdminMark() {
  return <span className="admin-mark" aria-hidden="true">S</span>;
}

function AdminMetric({ label, value, note, icon, tone }) {
  return (
    <article className="admin-metric">
      <div className={`admin-metric-icon ${tone}`} aria-hidden="true">{icon}</div>
      <div className="admin-metric-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
      <span className="admin-metric-arrow" aria-hidden="true">↗</span>
    </article>
  );
}

function AdminTransactionTable({ records, compact = false }) {
  if (!records.length) {
    return <div className="admin-empty"><span>⌁</span><strong>No transactions found</strong><p>New predictions will appear here as they are recorded.</p></div>;
  }
  return (
    <div className="admin-table-scroll">
      <table className="admin-table">
        <thead><tr><th>TRANSACTION</th><th>ACCOUNT</th><th>AMOUNT</th><th>RISK RESULT</th><th>DATE</th></tr></thead>
        <tbody>
          {records.slice(0, compact ? 6 : records.length).map((item) => (
            <tr key={item.id}>
              <td><strong className="admin-txid">TX-{String(item.id).padStart(5, "0")}</strong></td>
              <td>{item.username}</td>
              <td className="admin-amount">{currency(item.amount)}</td>
              <td><span className={`admin-pill ${item.prediction === 1 ? "is-fraud" : "is-safe"}`}><i />{item.result}</span></td>
              <td>{shortDate(item.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OverviewPage({ overview, reports, transactions, error, onNavigate }) {
  const maxCount = Math.max(1, ...(reports?.daily || []).map((day) => day.total));
  return (
    <div className="admin-content">
      <div className="admin-page-heading">
        <div><span className="admin-eyebrow">ADMINISTRATION / OVERVIEW</span><h1>Fraud operations at a glance.</h1><p>Here&apos;s a real-time view of your fraud monitoring platform.</p></div>
        <button className="admin-button admin-button-primary" onClick={() => onNavigate("reports")} type="button">View fraud reports <span>→</span></button>
      </div>
      {error && <div className="admin-alert" role="alert">{error}</div>}
      <section className="admin-metrics" aria-label="Platform statistics">
        <AdminMetric icon="◎" label="Total users" note="Registered accounts" tone="blue" value={(overview?.total_users || 0).toLocaleString()} />
        <AdminMetric icon="↗" label="Transactions" note="All recorded predictions" tone="purple" value={(overview?.total_transactions || 0).toLocaleString()} />
        <AdminMetric icon="!" label="Fraud detected" note={`${overview?.fraud_rate || 0}% detection rate`} tone="red" value={(overview?.fraud_transactions || 0).toLocaleString()} />
        <AdminMetric icon="✓" label="Safe transactions" note="Cleared by the model" tone="green" value={(overview?.safe_transactions || 0).toLocaleString()} />
      </section>
      <section className="admin-overview-grid">
        <article className="admin-panel admin-activity">
          <div className="admin-panel-heading"><div><h2>Transaction activity</h2><p>Daily volume across the last 30 days</p></div><span className="admin-chart-key"><i /> Total</span></div>
          <div className="admin-bars" role="img" aria-label="Daily transaction counts during the last 30 days">
            {(reports?.daily || []).map((day) => <span key={day.date} title={`${day.date}: ${day.total} transactions`}><i style={{ height: `${Math.max(3, (day.total / maxCount) * 100)}%` }} /></span>)}
          </div>
          <div className="admin-chart-labels"><span>30 days ago</span><span>Today</span></div>
        </article>
        <article className="admin-panel admin-health">
          <div className="admin-panel-heading"><div><h2>Platform health</h2><p>Account and prediction activity</p></div><span className="admin-live"><i /> LIVE</span></div>
          <div className="admin-health-row"><span><i className="health-users" /> Active accounts</span><strong>{(overview?.active_users || 0).toLocaleString()}</strong></div>
          <div className="admin-health-row"><span><i className="health-fraud" /> Fraud detections</span><strong>{(overview?.fraud_transactions || 0).toLocaleString()}</strong></div>
          <div className="admin-health-row"><span><i className="health-safe" /> Safe outcomes</span><strong>{(overview?.safe_transactions || 0).toLocaleString()}</strong></div>
          <div className="admin-health-note"><span>✦</span> Predictions continue to use your existing model service.</div>
        </article>
      </section>
      <section className="admin-panel admin-recent">
        <div className="admin-panel-heading"><div><h2>Latest transactions</h2><p>Recent platform-wide prediction activity</p></div><button className="admin-link-button" onClick={() => onNavigate("transactions")} type="button">All transactions →</button></div>
        <AdminTransactionTable compact records={transactions} />
      </section>
      <p className="admin-disclaimer">Fraud classifications are model outputs for review. Confirm decisions with your organization&apos;s established procedures.</p>
    </div>
  );
}

function UsersPage({ users, search, onSearch, loading, error, onEdit, onDelete, currentUserId }) {
  return (
    <div className="admin-content">
      <div className="admin-page-heading"><div><span className="admin-eyebrow">ADMINISTRATION / USERS</span><h1>User management</h1><p>Review and manage Sentinel accounts and access status.</p></div><span className="admin-count-label">{users.length} accounts shown</span></div>
      {error && <div className="admin-alert" role="alert">{error}</div>}
      <section className="admin-panel admin-data-panel">
        <div className="admin-toolbar"><div><h2>All users</h2><p>Search by name, username, or email</p></div><label className="admin-search"><span aria-hidden="true">⌕</span><input aria-label="Search users" onChange={(event) => onSearch(event.target.value)} placeholder="Search users..." type="search" value={search} /></label></div>
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading users…</div> : users.length ? (
          <div className="admin-table-scroll"><table className="admin-table admin-users-table"><thead><tr><th>USER</th><th>EMAIL</th><th>TRANSACTIONS</th><th>JOINED</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
            {users.map((item) => <tr key={item.id}>
              <td><div className="admin-user-cell"><span className="admin-user-avatar">{(item.first_name || item.username).slice(0, 1).toUpperCase()}</span><div><strong>{item.username}</strong><small>{[item.first_name, item.last_name].filter(Boolean).join(" ") || "Sentinel account"}</small></div></div></td>
              <td>{item.email || "—"}</td><td>{item.transaction_count.toLocaleString()}</td><td>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.joined_at))}</td>
              <td><span className={`admin-status ${item.is_active ? "status-active" : "status-inactive"}`}><i />{item.is_active ? "Active" : "Inactive"}</span></td>
              <td><div className="admin-row-actions"><button aria-label={`Edit ${item.username}`} onClick={() => onEdit(item)} type="button">Edit</button><button aria-label={`Delete ${item.username}`} disabled={item.id === currentUserId} onClick={() => onDelete(item)} type="button">Delete</button></div></td>
            </tr>)}
          </tbody></table></div>
        ) : <div className="admin-empty"><span>◎</span><strong>No users match that search</strong><p>Try a different name, username, or email.</p></div>}
      </section>
    </div>
  );
}

function TransactionsPage({ transactions, search, result, onSearch, onResult, loading, error }) {
  return (
    <div className="admin-content">
      <div className="admin-page-heading"><div><span className="admin-eyebrow">ADMINISTRATION / TRANSACTIONS</span><h1>Transaction history</h1><p>Inspect prediction results across all user accounts.</p></div><span className="admin-count-label">Up to 500 latest records</span></div>
      {error && <div className="admin-alert" role="alert">{error}</div>}
      <section className="admin-panel admin-data-panel">
        <div className="admin-toolbar"><div><h2>All transactions</h2><p>Search by account or transaction ID</p></div><div className="admin-filters"><label className="admin-search"><span aria-hidden="true">⌕</span><input aria-label="Search transactions" onChange={(event) => onSearch(event.target.value)} placeholder="Search records..." type="search" value={search} /></label><select aria-label="Filter by result" onChange={(event) => onResult(event.target.value)} value={result}><option value="">All results</option><option value="fraud">Fraud</option><option value="safe">Safe</option></select></div></div>
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading transactions…</div> : <AdminTransactionTable records={transactions} />}
      </section>
    </div>
  );
}

function ReportsPage({ reports, error }) {
  const fraudShare = reports?.total_transactions ? (reports.fraud_transactions / reports.total_transactions) * 100 : 0;
  const maxCount = Math.max(1, ...(reports?.daily || []).map((day) => day.total));
  return (
    <div className="admin-content">
      <div className="admin-page-heading"><div><span className="admin-eyebrow">ADMINISTRATION / ANALYTICS</span><h1>Fraud detection reports</h1><p>Understand model outcomes and platform-wide fraud trends.</p></div><span className="admin-report-period">ALL TIME · 30-DAY TREND</span></div>
      {error && <div className="admin-alert" role="alert">{error}</div>}
      <section className="admin-report-summary">
        <article className="admin-report-card"><span>Total predictions</span><strong>{(reports?.total_transactions || 0).toLocaleString()}</strong><small>Across all accounts</small></article>
        <article className="admin-report-card"><span>Fraud detections</span><strong className="report-red">{(reports?.fraud_transactions || 0).toLocaleString()}</strong><small>Classified as potential fraud</small></article>
        <article className="admin-report-card"><span>Safe outcomes</span><strong className="report-green">{(reports?.safe_transactions || 0).toLocaleString()}</strong><small>Classified as legitimate</small></article>
        <article className="admin-report-card"><span>Overall fraud rate</span><strong>{fraudShare.toFixed(1)}<small className="report-percent">%</small></strong><small>Share of all predictions</small></article>
      </section>
      <section className="admin-panel admin-report-chart">
        <div className="admin-panel-heading"><div><h2>Daily detection volume</h2><p>Fraud and safe predictions over the last 30 days</p></div><div className="admin-report-legend"><span><i className="legend-fraud" /> Fraud</span><span><i className="legend-safe" /> Safe</span></div></div>
        <div className="admin-report-bars" role="img" aria-label="Daily fraud and safe transaction counts for the last 30 days">
          {(reports?.daily || []).map((day) => <div className="admin-report-day" key={day.date} title={`${day.date}: ${day.fraud} fraud, ${day.total - day.fraud} safe`}><i className="report-safe-bar" style={{ height: `${Math.max(day.total ? 4 : 0, ((day.total - day.fraud) / maxCount) * 100)}%` }} /><i className="report-fraud-bar" style={{ height: `${Math.max(day.fraud ? 4 : 0, (day.fraud / maxCount) * 100)}%` }} /></div>)}
        </div>
        <div className="admin-chart-labels"><span>30 days ago</span><span>Today</span></div>
      </section>
      <div className="admin-report-note"><span>i</span><p><strong>Responsible review</strong> Model outputs are intended to support investigation, not replace human review. Review confirmed outcomes with your team before taking action.</p></div>
    </div>
  );
}

function UserEditor({ user, currentUserId, onClose, onSave }) {
  const [form, setForm] = useState({ email: user.email || "", first_name: user.first_name || "", last_name: user.last_name || "", is_active: user.is_active });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(user.id, form);
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function change(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  return (
    <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="admin-editor-title" aria-modal="true" className="admin-modal" role="dialog">
        <button aria-label="Close editor" className="admin-modal-close" onClick={onClose} type="button">×</button>
        <span className="admin-eyebrow">ACCOUNT SETTINGS</span><h2 id="admin-editor-title">Edit {user.username}</h2><p>Update account details and access status.</p>
        <form className="admin-editor-form" onSubmit={submit}>
          <label>Email address<input name="email" onChange={change} type="email" value={form.email} /></label>
          <div className="admin-editor-names"><label>First name<input name="first_name" onChange={change} value={form.first_name} /></label><label>Last name<input name="last_name" onChange={change} value={form.last_name} /></label></div>
          <label className="admin-active-toggle"><input checked={form.is_active} disabled={user.id === currentUserId} name="is_active" onChange={change} type="checkbox" /> Account is active{user.id === currentUserId ? " (you cannot deactivate yourself)" : ""}</label>
          {error && <div className="admin-alert" role="alert">{error}</div>}
          <div className="admin-modal-actions"><button className="admin-button admin-button-quiet" onClick={onClose} type="button">Cancel</button><button className="admin-button admin-button-primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save changes"}</button></div>
        </form>
      </section>
    </div>
  );
}

export default function AdminDashboard({ user, onSignOut, theme, onToggleTheme }) {
  const [page, setPage] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [transactionSearch, setTransactionSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
        apiRequest("/admin/overview/"),
        apiRequest("/admin/reports/"),
        apiRequest("/admin/transactions/"),
      ])
      .then(([nextOverview, nextReports, transactionData]) => {
        if (!active) return;
        setOverview(nextOverview);
        setReports(nextReports);
        setRecentTransactions(transactionData.transactions);
        setTransactions(transactionData.transactions);
        setError("");
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (page !== "users") return;
    let active = true;
    apiRequest(`/admin/users/?search=${encodeURIComponent(userSearch)}`)
      .then((data) => { if (active) { setUsers(data.users); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, userSearch]);

  useEffect(() => {
    if (page !== "transactions") return;
    let active = true;
    const query = new URLSearchParams({ search: transactionSearch, result: resultFilter });
    apiRequest(`/admin/transactions/?${query}`)
      .then((data) => { if (active) { setTransactions(data.transactions); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, transactionSearch, resultFilter]);

  async function updateUser(userId, body) {
    await apiRequest(`/admin/users/${userId}/`, { method: "PATCH", body });
    setUsers((current) => current.map((item) => item.id === userId ? { ...item, ...body } : item));
    setNotice("Account details updated.");
  }

  async function deleteUser(target) {
    if (!window.confirm(`Delete ${target.username} and their account? This cannot be undone.`)) return;
    setError("");
    try {
      await apiRequest(`/admin/users/${target.id}/`, { method: "DELETE" });
      setUsers((current) => current.filter((item) => item.id !== target.id));
      setOverview((current) => current ? { ...current, total_users: Math.max(0, current.total_users - 1), active_users: Math.max(0, current.active_users - (target.is_active ? 1 : 0)) } : current);
      setNotice(`${target.username} was deleted.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const heading = adminNavigation.find((item) => item.id === page)?.label || "Overview";
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a aria-label="Sentinel administration home" className="admin-brand" href="/admin"><AdminMark /><span><strong>Sentinel</strong><small>CONTROL CENTER</small></span></a>
        <div className="admin-side-label">MANAGEMENT</div>
        <nav aria-label="Admin navigation" className="admin-navigation">
          {adminNavigation.map((item) => <button aria-current={page === item.id ? "page" : undefined} className={page === item.id ? "selected" : ""} key={item.id} onClick={() => { setLoading(item.id === "users" || item.id === "transactions"); setPage(item.id); setError(""); setNotice(""); }} type="button"><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}
        </nav>
        <div className="admin-sidebar-bottom"><div className="admin-secure"><span>◇</span><div><strong>Secure environment</strong><small>Django staff session</small></div></div><div className="admin-side-user"><span>{user.username.slice(0, 1).toUpperCase()}</span><div><strong>{user.username}</strong><small>Administrator</small></div><button aria-label="Sign out" onClick={onSignOut} title="Sign out" type="button">↗</button></div></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div className="admin-breadcrumb"><span>Sentinel</span><b>/</b><strong>{heading}</strong></div><div className="admin-top-actions"><span className="admin-session-status"><i /> Secure session</span><button aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} className="admin-theme-button" onClick={onToggleTheme} title="Toggle theme" type="button">{theme === "dark" ? "☼" : "◐"}</button><span className="admin-header-user">{user.username}</span><button className="admin-header-logout" onClick={onSignOut} type="button">Sign out</button></div></header>
        {notice && <div className="admin-toast" role="status">{notice}<button aria-label="Dismiss notification" onClick={() => setNotice("")} type="button">×</button></div>}
        {page === "overview" && <OverviewPage error={error} onNavigate={(target) => { setPage(target); setLoading(target === "users" || target === "transactions"); }} overview={overview} reports={reports} transactions={recentTransactions} />}
        {page === "users" && <UsersPage currentUserId={user.id} error={error} loading={loading} onDelete={deleteUser} onEdit={setEditingUser} onSearch={(value) => { setLoading(true); setUserSearch(value); }} search={userSearch} users={users} />}
        {page === "transactions" && <TransactionsPage error={error} loading={loading} onResult={(value) => { setLoading(true); setResultFilter(value); }} onSearch={(value) => { setLoading(true); setTransactionSearch(value); }} result={resultFilter} search={transactionSearch} transactions={transactions} />}
        {page === "reports" && <ReportsPage error={error} reports={reports} />}
      </main>
      {editingUser && <UserEditor currentUserId={user.id} key={editingUser.id} onClose={() => setEditingUser(null)} onSave={updateUser} user={editingUser} />}
    </div>
  );
}
