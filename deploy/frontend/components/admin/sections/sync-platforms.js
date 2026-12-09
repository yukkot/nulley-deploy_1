import SyncPlatformsPanel from '@/components/sync-platforms-panel';

export default function SyncPlatformsSection() {
  return (
    <div className="admin-hub__body">
      <div className="panel-card panel-card--wide">
        <SyncPlatformsPanel />
      </div>

      <div className="panel-card panel-card--wide">
        <h3>¿What does this button do?</h3>
        <p>
          Synchronize both databases in parallel, browsing researchers' profiles
          and downloading their most recent publications from the APIs
        </p>
      </div>
    </div>
  );
}
