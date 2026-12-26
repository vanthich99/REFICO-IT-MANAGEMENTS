import { useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, Bell, ChevronDown, CircleHelp, Clock3,
  Inbox, LayoutDashboard, LogOut, Menu, Plus, Search, Settings,
  TicketCheck, Users, X
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './App.css';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const chartData = [
  { name: 'Mon', tickets: 18 }, { name: 'Tue', tickets: 24 },
  { name: 'Wed', tickets: 21 }, { name: 'Thu', tickets: 31 },
  { name: 'Fri', tickets: 27 }, { name: 'Sat', tickets: 16 },
  { name: 'Sun', tickets: 19 },
];

function App() {
  const [token, setToken] = useState(localStorage.getItem('helpdesk-token'));
  const [login, setLogin] = useState({ email: 'admin@helpdesk.local', password: 'admin123' });
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({});
  const [filter, setFilter] = useState('All');
  const [priority, setPriority] = useState('All');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('Overview');
  const [modal, setModal] = useState(false);
  const [error, setError] = useState('');
  const [sidebar, setSidebar] = useState(false);

  async function api(path, options = {}) {
    const res = await fetch(API + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...options.headers },
    });
    if (res.status === 401) {
      localStorage.removeItem('helpdesk-token');
      setToken(null);
      throw new Error('Session expired');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function load() {
    try {
      const params = new URLSearchParams({ status: filter, priority, search });
      const [ticketData, statsData] = await Promise.all([
        api('/tickets?' + params),
        api('/stats'),
      ]);
      setTickets(ticketData);
      setStats(statsData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (token) load();
  }, [token, filter, priority, search]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(API + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(login),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem('helpdesk-token', data.token);
      setToken(data.token);
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTicket(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      await api('/tickets', { method: 'POST', body: JSON.stringify(payload) });
      setModal(false);
      e.currentTarget.reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(id, status) {
    await api(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    load();
  }

  const visibleTickets = useMemo(() => tickets, [tickets]);

  if (!token) {
    return (
      <main className="login-page">
        <section className="login-card">
          <div className="brand-mark"><TicketCheck size={30} /></div>
          <p className="eyebrow">IT SERVICE DESK</p>
          <h1>Welcome back</h1>
          <p className="login-subtitle">Sign in to manage support requests.</p>
          <form onSubmit={handleLogin}>
            <label>Email address<input type="email" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} /></label>
            <label>Password<input type="password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} /></label>
            {error && <p className="form-error">{error}</p>}
            <button className="primary-button" type="submit">Sign in</button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className={sidebar ? 'sidebar open' : 'sidebar'}>
        <div className="brand"><div className="brand-mark small"><TicketCheck size={20} /></div><span>Helpdesk</span></div>
        <nav>
          {[
            ['Overview', LayoutDashboard], ['Tickets', Inbox], ['Analytics', BarChart3],
            ['Users', Users], ['Settings', Settings],
          ].map(([name, Icon]) => (
            <button key={name} className={active === name ? 'nav-item active' : 'nav-item'} onClick={() => { setActive(name); setSidebar(false); }}>
              <Icon size={18} /><span>{name}</span>{name === 'Tickets' && <b>{stats.total || 0}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="help-button"><CircleHelp size={18} /> Help center</button>
          <div className="profile">
            <div className="avatar">AN</div>
            <div><strong>Alex Nguyen</strong><span>Administrator</span></div>
            <LogOut size={17} className="logout" onClick={() => { localStorage.removeItem('helpdesk-token'); setToken(null); }} />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebar(!sidebar)}><Menu size={20} /></button>
          <div className="search-box"><Search size={17} /><input placeholder="Search tickets, people..." value={search} onChange={e => setSearch(e.target.value)} /></div>
          <div className="top-actions"><button className="icon-button"><Bell size={19} /><i /></button><div className="top-avatar">AN</div></div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><p className="eyebrow">WORKSPACE</p><h1>{active}</h1></div>
            <button className="primary-button" onClick={() => setModal(true)}><Plus size={18} /> New ticket</button>
          </div>

          <section className="stats-grid">
            <StatCard icon={TicketCheck} label="Total tickets" value={stats.total || 0} note="+12.5%" color="blue" />
            <StatCard icon={Clock3} label="Open" value={stats.open || 0} note="Needs attention" color="orange" />
            <StatCard icon={Activity} label="In progress" value={stats.in_progress || 0} note="Active now" color="purple" />
            <StatCard icon={CircleHelp} label="Resolved" value={stats.resolved || 0} note="+8.2%" color="green" />
          </section>

          <section className="dashboard-grid">
            <div className="panel activity-panel">
              <div className="panel-heading"><div><h2>Ticket activity</h2><p>Last 7 days</p></div><button>Weekly <ChevronDown size={14} /></button></div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 5, left: -28, bottom: 0 }}>
                    <defs><linearGradient id="ticketFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6d5dfc" stopOpacity={0.25}/><stop offset="95%" stopColor="#6d5dfc" stopOpacity={0}/></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f5" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9aa3b2', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9aa3b2', fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="tickets" stroke="#6d5dfc" strokeWidth={3} fill="url(#ticketFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="panel priority-panel">
              <div className="panel-heading"><div><h2>Priority</h2><p>Current tickets</p></div></div>
              <div className="priority-list">
                <PriorityRow label="High" value={stats.high || 0} max={Math.max(stats.total || 1, 1)} color="#ef6a6a" />
                <PriorityRow label="Medium" value={Math.max((stats.total || 0) - (stats.high || 0) - 1, 0)} max={Math.max(stats.total || 1, 1)} color="#f2b84b" />
                <PriorityRow label="Low" value={1} max={Math.max(stats.total || 1, 1)} color="#52b788" />
              </div>
            </div>
          </section>

          <section className="panel tickets-panel">
            <div className="panel-heading ticket-heading">
              <div><h2>Recent tickets</h2><p>Latest support requests</p></div>
              <div className="filters">
                <select value={filter} onChange={e => setFilter(e.target.value)}><option>All</option><option>Open</option><option>In Progress</option><option>Pending</option><option>Resolved</option></select>
                <select value={priority} onChange={e => setPriority(e.target.value)}><option>All</option><option>High</option><option>Medium</option><option>Low</option></select>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ticket</th><th>Requester</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Created</th></tr></thead>
                <tbody>
                  {visibleTickets.map(ticket => (
                    <tr key={ticket.id}>
                      <td><strong>#{ticket.id}</strong><span>{ticket.subject}</span></td>
                      <td><div className="requester"><div className="mini-avatar">{ticket.requester.split(' ').map(x => x[0]).join('').slice(0,2)}</div>{ticket.requester}</div></td>
                      <td><span className={`priority-badge ${ticket.priority?.toLowerCase()}`}>{ticket.priority}</span></td>
                      <td><select className={`status-select ${ticket.status.toLowerCase().replace(' ', '-')}`} value={ticket.status} onChange={e => updateStatus(ticket.id, e.target.value)}><option>Open</option><option>In Progress</option><option>Pending</option><option>Resolved</option></select></td>
                      <td>{ticket.assignee || 'Unassigned'}</td>
                      <td>{ticket.created || new Date(ticket.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {modal && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal(false)}>
          <form className="modal" onSubmit={createTicket}>
            <div className="modal-heading"><div><p className="eyebrow">SUPPORT REQUEST</p><h2>Create new ticket</h2></div><button type="button" onClick={() => setModal(false)}><X size={20} /></button></div>
            <label>Subject<input name="subject" required placeholder="Briefly describe the issue" /></label>
            <label>Description<textarea name="description" rows="3" placeholder="Add relevant details" /></label>
            <div className="form-row"><label>Requester<input name="requester" required placeholder="Full name" /></label><label>Assignee<input name="assignee" placeholder="Team member" /></label></div>
            <div className="form-row"><label>Category<select name="category"><option>General</option><option>Hardware</option><option>Software</option><option>Network</option><option>Access</option></select></label><label>Priority<select name="priority"><option>Medium</option><option>High</option><option>Low</option></select></label></div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(false)}>Cancel</button><button type="submit" className="primary-button">Create ticket</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, note, color }) {
  return (
    <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={20} /></div><div><p>{label}</p><strong>{value}</strong><span>{note}</span></div></div>
  );
}

function PriorityRow({ label, value, max, color }) {
  return <div className="priority-row"><div><span><i style={{ background: color }} />{label}</span><strong>{value}</strong></div><div className="progress"><b style={{ width: `${Math.max(6, (value / max) * 100)}%`, background: color }} /></div></div>;
}

export default App;
