import { useEffect, useState } from 'react';

function App() {
  const [status, setStatus] = useState('Checking server...');

  useEffect(() => {
    fetch('http://localhost:4000/api/health')
      .then((res) => res.json())
      .then((data) => setStatus(data.message))
      .catch(() => setStatus('Could not reach the server'));
  }, []);

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>ConfigDrift</h1>
      <p>{status}</p>
    </div>
  );
}

export default App;