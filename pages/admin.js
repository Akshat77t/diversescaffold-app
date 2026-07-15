import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

const ADMIN_PASSWORD = 'diversescaffold2026';

export default function Admin() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function fetchData() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin-data', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: ADMIN_PASSWORD }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.participants);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogin() {
    if (password === ADMIN_PASSWORD) {
      setAuthed(true);
      fetchData();
    } else {
      setError('Wrong password');
    }
  }

  const completed2 = data.filter(p => p.session2_completed).length;
  const completed1only = data.filter(p => p.session1_completed && !p.session2_completed).length;
  const started = data.filter(p => !p.session1_completed).length;

  if (!authed) {
    return (
      <div className="container" style={{ maxWidth: '400px' }}>
        <h1>Admin</h1>
        <div className="field">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            placeholder="Password"
          />
        </div>
        {error && <div className="error-msg">{error}</div>}
        <button className="btn" onClick={handleLogin}>Login</button>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>DiverseScaffold — Admin</h1>
      <button className="btn btn-secondary" onClick={fetchData} style={{ marginBottom: '24px', fontSize: '13px', padding: '8px 16px' }}>
        Refresh
      </button>

      <div style={{ display: 'flex', gap: '16px', marginBottom: '32px', flexWrap: 'wrap' }}>
        <div className="card" style={{ flex: 1, minWidth: '140px', textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: 700 }}>{data.length}</div>
          <div style={{ fontSize: '13px', color: '#777' }}>Total enrolled</div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: '140px', textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#27ae60' }}>{completed2}</div>
          <div style={{ fontSize: '13px', color: '#777' }}>Both sessions done</div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: '140px', textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#e67e22' }}>{completed1only}</div>
          <div style={{ fontSize: '13px', color: '#777' }}>Awaiting session 2</div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: '140px', textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#999' }}>{started}</div>
          <div style={{ fontSize: '13px', color: '#777' }}>Not started</div>
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}
      {loading && <p>Loading...</p>}

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #e8e8e8', textAlign: 'left' }}>
            <th style={{ padding: '10px 12px' }}>Code</th>
            <th style={{ padding: '10px 12px' }}>Order</th>
            <th style={{ padding: '10px 12px' }}>Session 1</th>
            <th style={{ padding: '10px 12px' }}>Session 2 available</th>
            <th style={{ padding: '10px 12px' }}>Session 2</th>
            <th style={{ padding: '10px 12px' }}>Ratings</th>
          </tr>
        </thead>
        <tbody>
          {data.map(p => {
            const s2available = p.session1_completed_at
              ? new Date() >= new Date(new Date(p.session1_completed_at).getTime() + 7 * 86400000)
              : false;
            return (
              <tr key={p.anon_code} style={{ borderBottom: '1px solid #f0f0f0' }}>
                <td style={{ padding: '10px 12px', fontFamily: 'monospace' }}>{p.anon_code}</td>
                <td style={{ padding: '10px 12px', color: '#777', fontSize: '12px' }}>
                  {p.order_assignment === 'generic_first' ? 'G→P' : 'P→G'}
                </td>
                <td style={{ padding: '10px 12px' }}>
                  {p.session1_completed
                    ? <span style={{ color: '#27ae60' }}>✓ done</span>
                    : p.session1_started
                    ? <span style={{ color: '#e67e22' }}>in progress</span>
                    : <span style={{ color: '#ccc' }}>—</span>}
                </td>
                <td style={{ padding: '10px 12px' }}>
                  {p.session1_completed
                    ? s2available
                      ? <span style={{ color: '#27ae60' }}>✓ ready</span>
                      : <span style={{ color: '#e67e22' }}>
                          {p.session1_completed_at
                            ? `${Math.ceil((new Date(new Date(p.session1_completed_at).getTime() + 7 * 86400000) - new Date()) / 86400000)}d left`
                            : '—'}
                        </span>
                    : <span style={{ color: '#ccc' }}>—</span>}
                </td>
                <td style={{ padding: '10px 12px' }}>
                  {p.session2_completed
                    ? <span style={{ color: '#27ae60' }}>✓ done</span>
                    : p.session2_started
                    ? <span style={{ color: '#e67e22' }}>in progress</span>
                    : <span style={{ color: '#ccc' }}>—</span>}
                </td>
                <td style={{ padding: '10px 12px' }}>
                  {[p.rating1, p.rating2].filter(Boolean).join(' / ') || '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}