import {
  complaintCategoryLabels,
  complaintCategoryValues,
  complaintStatusLabels,
  complaintStatusValues,
} from '@/schemas/enums'
import {
  hasActiveFilters,
  type DashboardFilters,
  type SortOption,
} from './dashboardLogic'

interface ComplaintFiltersProps {
  filters: DashboardFilters
  onChange: (filters: DashboardFilters) => void
  sort: SortOption
  onSortChange: (sort: SortOption) => void
}

const inputClass =
  'min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-primary'

export function ComplaintFilters({
  filters,
  onChange,
  sort,
  onSortChange,
}: ComplaintFiltersProps) {
  function set<K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) {
    onChange({ ...filters, [key]: value })
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="flex flex-col gap-1 lg:col-span-2">
          <span className="text-xs font-medium text-slate-600">Search</span>
          <input
            type="search"
            placeholder="Reference, customer, product, SKU, batch…"
            value={filters.search}
            onChange={(event) => set('search', event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Status</span>
          <select
            value={filters.status}
            onChange={(event) =>
              set('status', event.target.value as DashboardFilters['status'])
            }
            className={inputClass}
          >
            <option value="all">All statuses</option>
            {complaintStatusValues.map((value) => (
              <option key={value} value={value}>
                {complaintStatusLabels[value]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Category</span>
          <select
            value={filters.category}
            onChange={(event) =>
              set('category', event.target.value as DashboardFilters['category'])
            }
            className={inputClass}
          >
            <option value="all">All categories</option>
            {complaintCategoryValues.map((value) => (
              <option key={value} value={value}>
                {complaintCategoryLabels[value]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">From date</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(event) => set('dateFrom', event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">To date</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(event) => set('dateTo', event.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="text-xs font-medium text-slate-600">Sort by</span>
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortOption)}
            className={inputClass}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="priority">Priority</option>
          </select>
        </label>

        {hasActiveFilters(filters) && (
          <button
            type="button"
            onClick={() =>
              onChange({
                search: '',
                status: 'all',
                category: 'all',
                dateFrom: '',
                dateTo: '',
                urgentOnly: false,
              })
            }
            className="text-sm font-medium text-brand-primary hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
