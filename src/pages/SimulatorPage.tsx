/** Simulateur d'algorithmique : écriture, exécution et sauvegarde des programmes. */
import { useState } from 'react';
import { Workspace } from '@/components/Workspace';
import { Modal } from '@/components/ui';
import { useSimulator, EMPTY_PROGRAM } from '@/store/simulator';
import { usePrograms, algoName } from '@/store/programs';
import { useProgress } from '@/store/progress';
import { exportTextFile, importTextFile, safeFileName } from '@/lib/platform';
import { toast } from '@/store/toast';

export function SimulatorPage() {
  const { code, setCode, programId, programName, open } = useSimulator();
  const programs = usePrograms();
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState('');

  const current = programId ? programs.get(programId) : undefined;
  const dirty = current ? current.code !== code : false;

  const doSave = (n: string) => {
    if (current) {
      programs.update(current.id, { code, name: n || current.name });
      open(code, current.id, n || current.name);
      toast('Programme enregistré', 'success');
    } else {
      const p = programs.create(n || algoName(code) || 'Mon programme', code);
      open(code, p.id, p.name);
      useProgress.getState().recordSavedProgram();
      toast('Programme enregistré dans « Mes programmes »', 'success');
    }
    setSaveOpen(false);
  };

  const fileActions = {
    onSave: () => {
      if (current) doSave(current.name);
      else {
        setName(algoName(code) ?? '');
        setSaveOpen(true);
      }
    },
    onNew: () => {
      if (dirty && !window.confirm('Les modifications non enregistrées seront perdues. Continuer ?')) return;
      open(EMPTY_PROGRAM, null, null);
    },
    onImport: async () => {
      const f = await importTextFile();
      if (!f) return;
      open(f.content, null, f.name);
      toast(`« ${f.name} » importé`, 'success');
    },
    onExport: async () => {
      const n = current?.name ?? programName ?? algoName(code) ?? 'programme';
      const r = await exportTextFile(safeFileName(n), code);
      if (r !== 'cancelled') toast(r === 'shared' ? 'Programme exporté' : `Fichier ${safeFileName(n)} téléchargé`, 'success');
    },
  };

  const title = (
    <span>
      {current?.name ?? programName ?? 'Brouillon'}
      {dirty && <span className="ml-1 text-orange">•</span>}
      <span className="ml-2 text-xs font-normal text-slate-500">sauvegarde automatique du brouillon</span>
    </span>
  );

  return (
    <>
      <Workspace code={code} onCodeChange={setCode} fileActions={fileActions} title={title} />
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Enregistrer le programme">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            doSave(name.trim());
          }}
          className="space-y-3"
        >
          <label className="block text-sm font-medium" htmlFor="prog-name">
            Nom du programme
          </label>
          <input id="prog-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Calcul de moyenne" autoFocus maxLength={60} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setSaveOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
