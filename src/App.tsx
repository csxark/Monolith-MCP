import { useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { PlaygroundStudio } from './components/PlaygroundStudio';

export default function App() {
  const [view, setView] = useState<'landing' | 'playground'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('view') === 'playground') {
        return 'playground';
      }
    }
    return 'landing';
  });
  const [initialPresetId, setInitialPresetId] = useState<string | undefined>(undefined);

  const openPlayground = (presetId?: string) => {
    setInitialPresetId(presetId);
    setView('playground');
    window.scrollTo({ top: 0 });
  };

  if (view === 'playground') {
    return (
      <PlaygroundStudio
        initialPresetId={initialPresetId}
        onBackToLanding={() => {
          setView('landing');
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return <LandingPage onOpenPlayground={openPlayground} />;
}
