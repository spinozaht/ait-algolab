/** Racine de l'application : choisit la page selon l'adresse (#/section/identifiant). */
import { useEffect } from 'react';
import { useRoute } from '@/lib/router';
import { Layout } from '@/components/Layout';
import { Toasts } from '@/components/ui';
import { HomePage } from '@/pages/HomePage';
import { SimulatorPage } from '@/pages/SimulatorPage';
import { LearnPage, LessonPage } from '@/pages/LearnPages';
import { ExercisesPage, ExercisePage } from '@/pages/ExercisePages';
import { QuestHub, QuestGame } from '@/pages/QuestPages';
import { ProgramsPage } from '@/pages/ProgramsPage';
import { ProgressPage } from '@/pages/ProgressPage';
import { DocsPage } from '@/pages/DocsPage';
import { exerciseById } from '@/data/exercises';
import { GAMES, type GameId } from '@/quest/games';

export function App() {
  const [section = 'accueil', id] = useRoute();

  useEffect(() => {
    const titles: Record<string, string> = {
      accueil: 'Accueil', simulateur: 'Simulateur', apprentissage: 'Apprentissage', exercices: 'Exercices',
      quest: 'Variable Quest', programmes: 'Mes programmes', progression: 'Ma progression', documentation: 'Documentation',
    };
    document.title = `${titles[section] ?? 'AIT AlgoLab'} · AIT AlgoLab`;
  }, [section]);

  let page: React.ReactNode;
  let fullBleed = false;
  switch (section) {
    case 'simulateur':
      page = <SimulatorPage />;
      fullBleed = true;
      break;
    case 'apprentissage':
      page = id ? <LessonPage id={id} /> : <LearnPage />;
      break;
    case 'exercices': {
      page = id ? <ExercisePage id={id} /> : <ExercisesPage />;
      const ex = id ? exerciseById(id) : undefined;
      fullBleed = !!ex && ex.kind !== 'qcm';
      break;
    }
    case 'quest':
      page = id && GAMES.some((g) => g.id === id) ? <QuestGame key={id} id={id as GameId} /> : <QuestHub />;
      break;
    case 'programmes':
      page = <ProgramsPage />;
      break;
    case 'progression':
      page = <ProgressPage />;
      break;
    case 'documentation':
      page = <DocsPage id={id} />;
      break;
    default:
      page = <HomePage />;
  }

  return (
    <>
      <Layout route={section} fullBleed={fullBleed}>
        {page}
      </Layout>
      <Toasts />
    </>
  );
}
