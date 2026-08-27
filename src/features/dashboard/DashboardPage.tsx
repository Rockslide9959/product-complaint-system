import { useMemo, useState } from 'react'
import { useComplaintsRealtime } from './useComplaintsRealtime'
import {
  computeStats,
  defaultFilters,
  filterComplaints,
  partitionByCompletion,
  sortComplaints,
  type DashboardFilters,
  type SortOption,
} from './dashboardLogic'
import { StatsCards } from './StatsCards'
import { ComplaintFilters } from './ComplaintFilters'
import { ComplaintList } from './ComplaintList'
import { NewComplaintToast } from './NewComplaintToast'

export default function DashboardPage() {
  const { complaints, isLoading, error, newlyArrived, dismissNewlyArrived } =
    useComplaintsRealtime()
  const [filters, setFilters] = useState<DashboardFilters>(defaultFilters)
  const [sort, setSort] = useState<SortOption>('newest')

  const stats = useMemo(() => computeStats(complaints), [complaints])
  const { active: activeComplaints, completed: completedComplaints } = useMemo(() => {
    const visible = sortComplaints(filterComplaints(complaints, filters), sort)
    return partitionByCompletion(visible)
  }, [complaints, filters, sort])

  function toggleUrgentOnly() {
    setFilters((prev) => ({ ...prev, urgentOnly: !prev.urgentOnly }))
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">
        A live view of every submitted complaint. New complaints appear automatically.
      </p>

      <div className="mt-6">
        <StatsCards
          stats={stats}
          onUrgentClick={toggleUrgentOnly}
          urgentActive={filters.urgentOnly}
        />
      </div>

      <div className="mt-6">
        <ComplaintFilters
          filters={filters}
          onChange={setFilters}
          sort={sort}
          onSortChange={setSort}
        />
      </div>

      <div className="mt-4">
        {isLoading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">Loading complaints…</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-6 text-center"
          >
            <p className="text-sm text-red-800">{error}</p>
          </div>
        ) : complaints.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm text-slate-600">
              No complaints have been submitted yet.
            </p>
          </div>
        ) : (
          <ComplaintList complaints={activeComplaints} />
        )}
      </div>

      {!isLoading && !error && completedComplaints.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900">
            Completed complaints
            <span className="ml-2 text-sm font-normal text-slate-500">
              {completedComplaints.length}
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Complaints staff have marked as complete. They stay here for reference and can
            be reopened from the complaint page.
          </p>
          <div className="mt-4">
            <ComplaintList complaints={completedComplaints} />
          </div>
        </div>
      )}

      <NewComplaintToast complaints={newlyArrived} onDismiss={dismissNewlyArrived} />
    </div>
  )
}
