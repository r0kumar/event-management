import { useAuth } from '../../hooks/useAuth.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';

/**
 * Phase 1 authenticated landing view displaying the signed-in organization.
 * Full stats, event lists, and creation wizard will be added in Phase 2.
 */
export function DashboardPage() {
  const { organization } = useAuth();

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {organization?.logoUrl ? (
              <img
                src={organization.logoUrl}
                alt={organization.name}
                className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-100 text-xl font-bold text-indigo-700">
                {organization?.name?.charAt(0)?.toUpperCase() || 'O'}
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {organization?.name}
              </h1>
              <p className="text-sm text-slate-600">{organization?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">Role: {organization?.role}</Badge>
            <Badge variant={organization?.isActive ? 'success' : 'danger'}>
              {organization?.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </div>

        {organization?.description && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
            {organization.description}
          </p>
        )}
      </div>

      <div className="mt-6">
        <EmptyState
          title="Events & Analytics Ready Next"
          description="Your organization session is active. Event creation, My Events list, and dashboard metrics will be added in Phase 2."
        />
      </div>
    </main>
  );
}
