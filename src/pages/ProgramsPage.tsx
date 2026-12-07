/** Mes programmes : liste, ouverture, renommage, duplication, suppression, import et export (.algo). */
import { useMemo, useState } from 'react';
import { FolderOpen, Plus, Upload, Download, Copy, Pencil, Trash2, Play, Search } from 'lucide-react';
import { usePrograms, algoName, type SavedProgram } from '@/store/programs';
import { useProgress } from '@/store/progress';
import { openInSimulator, EMPTY_PROGRAM } from '@/store/simulator';
import { exportTextFile, importTextFile, safeFileName } from '@/lib/platform';
import { toast } from '@/store/toast';
import { CodeBlock, Modal, PageHeader } from '@/components/ui';

const fmt = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function ProgramsPage() {
  const { programs, create, update, duplicate, remove, hydrated } = usePrograms();
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<SavedProgram | null>(null);
  const [newName, setNewName] = useState('');
  const [deleting, setDeleting] = useState<SavedProgram | null>(null);
  const [preview, setPreview] = useState<SavedProgram | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...programs].sort((a, b) => b.updatedAt - a.updatedAt).filter((p) => !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q));
  }, [programs, query]);

  const onImport = async () => {
    const f = await importTextFile();
    if (!f) return;
    const p = create(algoName(f.content) ?? f.name.replace(/\.(algo|txt)$/i, ''), f.content);
    useProgress.getState().recordSavedProgram();
    toast(`« ${p.name} » importé dans tes programmes`, 'success');
  };

  const onExport = async (p: SavedProgram) => {
    const r = await exportTextFile(safeFileName(p.name), p.code);
    if (r !== 'cancelled') toast(r === 'shared' ? 'Programme exporté' : `Fichier ${safeFileName(p.name)} téléchargé`, 'success');
  };

  return (
    <div>
      <PageHeader
        icon={<FolderOpen size={22} />}
        title="Mes programmes"
        subtitle="Tes programmes sont enregistrés sur cet appareil et restent disponibles hors connexion."
        actions={
          <>
            <button className="btn-outline" onClick={onImport}>
              <Upload size={16} /> Importer
            </button>
            <button className="btn-primary" onClick={() => openInSimulator(EMPTY_PROGRAM)}>
              <Plus size={16} /> Nouveau programme
            </button>
          </>
        }
      />

      <div className="relative mb-4">
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" placeholder="Rechercher un programme…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Rechercher un programme" />
      </div>

      {!hydrated ? (
        <p className="text-sm text-slate-500">Chargement…</p>
      ) : list.length === 0 ? (
        <div className="card p-8 text-center">
          <FolderOpen className="mx-auto mb-2 text-slate-400" size={32} />
          <p className="font-medium">{programs.length ? 'Aucun programme ne correspond à ta recherche.' : 'Tu n’as encore enregistré aucun programme.'}</p>
          <p className="mt-1 text-sm text-slate-500">Dans le simulateur, appuie sur « Enregistrer » pour garder ton travail ici.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((p) => (
            <div key={p.id} className="card flex flex-col p-4">
              <button className="min-w-0 text-left" onClick={() => setPreview(p)}>
                <div className="truncate font-semibold text-ait-900 dark:text-white">{p.name}</div>
                <div className="text-xs text-slate-500">
                  Modifié le {fmt(p.updatedAt)} · {p.code.split('\n').length} lignes
                </div>
                <pre className="mt-2 line-clamp-3 overflow-hidden rounded-md bg-slate-50 p-2 font-mono text-xs whitespace-pre-wrap text-slate-600 dark:bg-night-950 dark:text-slate-300">{p.code.trim().split('\n').slice(0, 3).join('\n')}</pre>
              </button>
              <div className="mt-3 flex flex-wrap gap-1">
                <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => openInSimulator(p.code, p.id, p.name)}>
                  <Play size={14} /> Ouvrir
                </button>
                <button
                  className="btn-ghost px-2 py-1.5 text-xs"
                  onClick={() => {
                    setRenaming(p);
                    setNewName(p.name);
                  }}
                >
                  <Pencil size={14} /> Renommer
                </button>
                <button
                  className="btn-ghost px-2 py-1.5 text-xs"
                  onClick={() => {
                    const c = duplicate(p.id);
                    if (c) toast(`Copie créée : « ${c.name} »`, 'success');
                  }}
                >
                  <Copy size={14} /> Dupliquer
                </button>
                <button className="btn-ghost px-2 py-1.5 text-xs" onClick={() => onExport(p)}>
                  <Download size={14} /> Exporter
                </button>
                <button className="btn-ghost px-2 py-1.5 text-xs text-red-600 dark:text-red-400" onClick={() => setDeleting(p)}>
                  <Trash2 size={14} /> Supprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!renaming} onClose={() => setRenaming(null)} title="Renommer le programme">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (renaming && newName.trim()) {
              update(renaming.id, { name: newName.trim() });
              toast('Programme renommé', 'success');
            }
            setRenaming(null);
          }}
        >
          <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus maxLength={60} aria-label="Nouveau nom" />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setRenaming(null)}>
              Annuler
            </button>
            <button type="submit" className="btn-primary" disabled={!newName.trim()}>
              Renommer
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Supprimer le programme ?">
        <p className="text-sm">
          « {deleting?.name} » sera supprimé définitivement de cet appareil. Pense à l’exporter si tu veux en garder une copie.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setDeleting(null)}>
            Annuler
          </button>
          <button
            className="btn bg-red-600 text-white hover:bg-red-700"
            onClick={() => {
              if (deleting) remove(deleting.id);
              toast('Programme supprimé', 'info');
              setDeleting(null);
            }}
          >
            <Trash2 size={16} /> Supprimer
          </button>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.name ?? ''} wide>
        {preview && (
          <>
            <CodeBlock code={preview.code} lineNumbers />
            <div className="mt-3 flex justify-end">
              <button className="btn-primary" onClick={() => openInSimulator(preview.code, preview.id, preview.name)}>
                <Play size={16} /> Ouvrir dans le simulateur
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
