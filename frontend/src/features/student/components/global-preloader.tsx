'use client';

import { useEffect, useState } from 'react';

const ASSETS = {
  python: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js',
  java: 'https://cjrtnc.leaningtech.com/3.0/cj3loader.js',
};

/**
 * Warms the browser cache for the Pyodide and CheerpJ runtimes after the
 * student portal becomes interactive, so the first coding question does not
 * pay the full download cost. Renders nothing.
 *
 * @returns `null`.
 */
export default function GlobalPreloader() {
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const loadPython = () => {
      if (loaded.python) return;

      // Loading in a worker keeps Pyodide's initialization off the main thread.
      const worker = new Worker(new URL('../../../workers/python.worker.ts', import.meta.url));
      worker.postMessage({ type: 'INIT', payload: { pyodideUrl: ASSETS.python } });

      worker.onmessage = (e) => {
        if (e.data.type === 'READY') {
          console.log('[Preloader] Python Runtime Cached');
          setLoaded((prev) => ({ ...prev, python: true }));
          // Terminate after caching; the browser cache keeps the runtime files.
          worker.terminate();
        }
      };
    };

    const loadJava = () => {
      if (loaded.java) return;

      // CheerpJ worker setup is complex, so warm the loader in the HTTP cache
      // instead of initializing the runtime.
      fetch(ASSETS.java, { mode: 'no-cors' })
        .then(() => {
          console.log('[Preloader] Java Runtime Loader Cached');
          setLoaded((prev) => ({ ...prev, java: true }));
        })
        .catch((err) => console.error('[Preloader] Java Cache Failed', err));
    };

    // Delay startup so preloading does not compete with the initial page load.
    const output = setTimeout(() => {
      loadPython();
      setTimeout(loadJava, 2000);
    }, 1500);

    return () => clearTimeout(output);
  }, []);

  return null;
}
