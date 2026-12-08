import { Routes, Route } from 'react-router-dom';

function Home() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>AWDF Frontend</h1>
      <p>React + Vite + React Router DOM starter is ready.</p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
}
