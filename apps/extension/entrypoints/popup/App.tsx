import { useEffect, useState } from 'react';
import { storage } from '#imports';
import { API_ORIGIN, STORAGE_ENABLED } from '../../lib/config';

export function App() {
  const [enabled, setEnabled] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    storage.getItem<boolean>(STORAGE_ENABLED).then((value) => {
      setEnabled(value ?? true);
      setLoaded(true);
    });
    const unwatch = storage.watch<boolean>(STORAGE_ENABLED, (value) =>
      setEnabled(value ?? true)
    );
    return () => unwatch();
  }, []);

  const toggle = async (next: boolean) => {
    setEnabled(next);
    await storage.setItem(STORAGE_ENABLED, next);
  };

  return (
    <div className="panel">
      <div className="row">
        <span className="title">MyEdit autocomplete</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={enabled}
            disabled={!loaded}
            onChange={(event) => toggle(event.target.checked)}
          />
          <span className="track" />
          <span className="thumb" />
        </label>
      </div>
      <p className="subtitle">
        {enabled
          ? 'Suggestions are on for LinkedIn. Type a sentence, press Tab to accept.'
          : 'Suggestions are paused.'}
      </p>
      <a href={API_ORIGIN} target="_blank" rel="noreferrer">
        Open MyEdit
      </a>
    </div>
  );
}
