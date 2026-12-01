import { useCallback, useEffect, useState } from 'react';
import { DictionaryDrawer } from './components/DictionaryDrawer';
import { StudioHeader } from './components/StudioHeader';
import { StetEditor } from './editor/StetEditor';
import { FloatingHud } from './hud/FloatingHud';
import { useEditorStore } from './stores/useEditorStore';

export function App() {
  const [isHud, setIsHud] = useState(() => window.location.hash === '#hud');

  useEffect(() => {
    const onHashChange = () => setIsHud(window.location.hash === '#hud');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (isHud) {
    return <FloatingHud />;
  }

  return <WritingStudio />;
}

function WritingStudio() {
  const [stats, setStats] = useState({ words: 0, chars: 0 });

  const lints = useEditorStore((s) => s.lints);
  const lintTimeMs = useEditorStore((s) => s.lintTimeMs);
  const isLinterReady = useEditorStore((s) => s.isLinterReady);
  const dialect = useEditorStore((s) => s.dialect);
  const personalDictionary = useEditorStore((s) => s.personalDictionary);
  const isDictionaryOpen = useEditorStore((s) => s.isDictionaryOpen);

  const setDialect = useEditorStore((s) => s.setDialect);
  const addWordToDictionary = useEditorStore((s) => s.addWordToDictionary);
  const removeWordFromDictionary = useEditorStore((s) => s.removeWordFromDictionary);
  const setDictionaryOpen = useEditorStore((s) => s.setDictionaryOpen);

  const handleStatsChange = useCallback((next: { words: number; chars: number }) => {
    setStats(next);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#141413]">
      <StudioHeader
        wordCount={stats.words}
        charCount={stats.chars}
        lintCount={lints.length}
        lintTimeMs={lintTimeMs}
        isLinterReady={isLinterReady}
        dictionaryCount={personalDictionary.length}
        onOpenDictionary={() => setDictionaryOpen(true)}
      />

      <main>
        <StetEditor onStatsChange={handleStatsChange} />
      </main>

      <DictionaryDrawer
        open={isDictionaryOpen}
        dialect={dialect}
        words={personalDictionary}
        onClose={() => setDictionaryOpen(false)}
        onDialectChange={setDialect}
        onAddWord={addWordToDictionary}
        onRemoveWord={removeWordFromDictionary}
      />
    </div>
  );
}

export default App;
