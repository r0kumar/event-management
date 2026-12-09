import { useEffect, useState } from 'react';
import { apiClient } from './api/client.js';

/**
 * Minimal Phase 0 shell verifying client render, Tailwind styling,
 * and connectivity to GET /api/health.
 */
function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        setLoading(true);
        setError('');
        const { data } = await apiClient.get('/health');
        if (active) {
          setHealth(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Unable to reach API server'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    checkHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Phase 0 Scaffold
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Event Management Platform
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Monorepo client and server are initialized. Checking{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
            GET /api/health
          </code>
          :
        </p>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          {loading && (
            <p className="text-slate-500">Checking backend health...</p>
          )}
          {!loading && error && (
            <p className="font-medium text-rose-600">Error: {error}</p>
          )}
          {!loading && health && (
            <dl className="space-y-1">
              <div className="flex justify-between">
                <dt className="text-slate-500">API Status</dt>
                <dd className="font-semibold text-emerald-700">
                  {health.status}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Database</dt>
                <dd className="font-medium text-slate-800">{health.db}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Uptime</dt>
                <dd className="font-medium text-slate-800">
                  {health.uptimeSeconds}s
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
