import { useDashboardData } from '@/hooks/useDashboardData';
import type { YkxjxErfassung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { YkxjxErfassungDialog } from '@/components/dialogs/YkxjxErfassungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconSearch, IconUsers,
  IconCalendar, IconUser, IconFileText,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a01fd234feddca7ec268856';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const { ykxjxErfassung, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<YkxjxErfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<YkxjxErfassung | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return ykxjxErfassung;
    return ykxjxErfassung.filter(r =>
      [r.fields.vorname, r.fields.nachname, r.fields.beschreibung]
        .some(v => v?.toLowerCase().includes(q))
    );
  }, [ykxjxErfassung, search]);

  const thisMonth = useMemo(() => {
    const now = new Date();
    return ykxjxErfassung.filter(r => {
      if (!r.fields.datum) return false;
      const d = new Date(r.fields.datum);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
  }, [ykxjxErfassung]);

  const withDescription = useMemo(
    () => ykxjxErfassung.filter(r => !!r.fields.beschreibung).length,
    [ykxjxErfassung]
  );

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Erfassungen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Alle Einträge verwalten</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0 gap-2">
          <IconPlus size={16} className="shrink-0" />
          Neuer Eintrag
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Gesamt"
          value={String(ykxjxErfassung.length)}
          description="Einträge erfasst"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Diesen Monat"
          value={String(thisMonth)}
          description="Neue Einträge"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Mit Beschreibung"
          value={String(withDescription)}
          description="Einträge mit Notiz"
          icon={<IconFileText size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
        <Input
          placeholder="Name oder Beschreibung suchen..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
          <IconUser size={48} className="text-muted-foreground" stroke={1.5} />
          <p className="text-base font-medium text-foreground">
            {search ? 'Keine Treffer gefunden' : 'Noch keine Einträge'}
          </p>
          <p className="text-sm text-muted-foreground">
            {search
              ? 'Versuche einen anderen Suchbegriff.'
              : 'Füge deinen ersten Eintrag hinzu.'}
          </p>
          {!search && (
            <Button onClick={() => setCreateOpen(true)} className="mt-2 gap-2">
              <IconPlus size={16} />
              Ersten Eintrag anlegen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(record => (
            <PersonCard
              key={record.record_id}
              record={record}
              onEdit={() => setEditRecord(record)}
              onDelete={() => setDeleteTarget(record)}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <YkxjxErfassungDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createYkxjxErfassungEntry(fields);
          fetchAll();
        }}
        enablePhotoScan={AI_PHOTO_SCAN['YkxjxErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['YkxjxErfassung']}
      />

      <YkxjxErfassungDialog
        open={!!editRecord}
        onClose={() => setEditRecord(null)}
        onSubmit={async (fields) => {
          if (!editRecord) return;
          await LivingAppsService.updateYkxjxErfassungEntry(editRecord.record_id, fields);
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['YkxjxErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['YkxjxErfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description={`Soll der Eintrag von ${deleteTarget?.fields.vorname ?? ''} ${deleteTarget?.fields.nachname ?? ''} wirklich gelöscht werden?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await LivingAppsService.deleteYkxjxErfassungEntry(deleteTarget.record_id);
          setDeleteTarget(null);
          fetchAll();
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function PersonCard({
  record,
  onEdit,
  onDelete,
}: {
  record: YkxjxErfassung;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { vorname, nachname, beschreibung, datum } = record.fields;
  const initials = [vorname, nachname]
    .filter(Boolean)
    .map(s => s![0].toUpperCase())
    .join('') || '?';
  const fullName = [vorname, nachname].filter(Boolean).join(' ') || 'Unbekannt';

  return (
    <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden flex flex-col">
      {/* Card Top */}
      <div className="flex items-start gap-3 p-4 pb-3">
        <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-sm font-bold text-primary">{initials}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground truncate">{fullName}</p>
          {datum && (
            <div className="flex items-center gap-1 mt-0.5">
              <IconCalendar size={12} className="shrink-0 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{formatDate(datum)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      {beschreibung && (
        <div className="px-4 pb-3">
          <p className="text-sm text-muted-foreground line-clamp-2">{beschreibung}</p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-auto border-t border-border flex">
        <button
          onClick={onEdit}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          <IconPencil size={14} className="shrink-0" />
          Bearbeiten
        </button>
        <div className="w-px bg-border" />
        <button
          onClick={onDelete}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors"
        >
          <IconTrash size={14} className="shrink-0" />
          Löschen
        </button>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-9 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
