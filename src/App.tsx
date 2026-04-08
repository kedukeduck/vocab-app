import { useEffect, useState } from 'react';
import { Home } from './pages/Home';
import { SetDetail } from './pages/SetDetail';
import { Study } from './pages/Study';
import { seedDemoData } from './db';
import './index.css';

type Page = 
  | { name: 'home' }
  | { name: 'set'; setId: string }
  | { name: 'study'; setId: string };

function App() {
  const [page, setPage] = useState<Page>({ name: 'home' });

  useEffect(() => {
    seedDemoData();
  }, []);

  return (
    <div className="min-h-screen">
      {page.name === 'home' && (
        <Home onSelectSet={setId => setPage({ name: 'set', setId })} />
      )}
      {page.name === 'set' && (
        <SetDetail
          setId={page.setId}
          onBack={() => setPage({ name: 'home' })}
          onStudy={setId => setPage({ name: 'study', setId })}
        />
      )}
      {page.name === 'study' && (
        <Study
          setId={page.setId}
          onBack={() => setPage({ name: 'set', setId: page.setId })}
        />
      )}
    </div>
  );
}

export default App;
