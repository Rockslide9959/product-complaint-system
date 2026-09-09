import type { DashboardStats } from './dashboardLogic'

interface StatTile {
  label: string
  value: number
  accent?: 'default' | 'urgent'
  onClick?: () => void
}

interface StatsCardsProps {
  stats: DashboardStats
  onUrgentClick: () => void
  urgentActive: boolean
}

export function StatsCards({ stats, onUrgentClick, urgentActive }: StatsCardsProps) {
  const tiles: StatTile[] = [
    { label: 'Active complaints', value: stats.total },
    { label: 'Open', value: stats.open },
    { label: 'In progress', value: stats.inProgress },
    { label: 'Awaiting factory response', value: stats.awaitingFactoryResponse },
    { label: 'Closed', value: stats.closed },
    {
      label: 'Requiring urgent attention',
      value: stats.urgent,
      accent: 'urgent',
      onClick: onUrgentClick,
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((tile) => {
        const isUrgentTile = tile.accent === 'urgent'
        const isActive = isUrgentTile && urgentActive
        const Wrapper = tile.onClick ? 'button' : 'div'
        return (
          <Wrapper
            key={tile.label}
            type={tile.onClick ? 'button' : undefined}
            onClick={tile.onClick}
            className={`rounded-lg border p-4 text-left ${
              isActive
                ? 'border-red-300 bg-red-50'
                : isUrgentTile && tile.value > 0
                  ? 'border-red-200 bg-white'
                  : 'border-slate-200 bg-white'
            } ${tile.onClick ? 'cursor-pointer transition-colors hover:border-slate-300' : ''}`}
          >
            <p
              className={`text-2xl font-semibold ${
                isUrgentTile && tile.value > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {tile.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{tile.label}</p>
          </Wrapper>
        )
      })}
    </div>
  )
}
