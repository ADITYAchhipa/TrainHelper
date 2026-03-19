import { useEffect, useState } from 'react';

function App() {
  const [status, setStatus] = useState('loading');
  const [train, setTrain] = useState(null);
  const [error, setError] = useState('');

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/status');
      const d = await r.json();
      if (d.status === 'TRAIN_PRESENT') {
        setStatus('TRAIN_PRESENT');
        setTrain(d);
      } else {
        setStatus('ROUTE_CLEAR');
        setTrain(null);
      }
    } catch (err) {
      setStatus('ERROR');
      setError(err.message);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="app-container">
      <div className="card">
        <h1>Debari → Udaipur Train Tracker</h1>
        <p className="subtitle">Tracks if a train is currently between Debari and Udaipur.</p>

        {status === 'loading' && <div className="chip">Loading status...</div>}
        {status === 'ERROR' && <div className="chip danger">Error: {error}</div>}
        {status === 'ROUTE_CLEAR' && <div className="chip green">Route is clear ✅</div>}
        {status === 'TRAIN_PRESENT' && train && (
          <div className="chip warning">
            Train {train.trainNo} on route, ETA {train.eta} minutes
          </div>
        )}

        <div className="footer">Auto refresh every 30s. For reliability, run backend scheduled check endpoint.</div>
      </div>
    </div>
  );
}

export default App;
