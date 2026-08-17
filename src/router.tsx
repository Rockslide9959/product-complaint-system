import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import HomePage from '@/features/home/HomePage'
import ProtectedRoute from '@/features/auth/ProtectedRoute'
import NotFoundPage from '@/features/misc/NotFoundPage'
import StaffLayout from '@/features/auth/StaffLayout'
import ErrorPage from '@/features/misc/ErrorPage'
import RouteLoadingFallback from '@/features/misc/RouteLoadingFallback'

// Everything below is lazy-loaded per route so the initial bundle a
// customer downloads to fill out the public form never includes the staff
// dashboard, complaint-detail editing forms, or (heaviest of all) the
// jsPDF-based PDF export — and vice versa, staff never pay for code paths
// they don't use either. See docs/ARCHITECTURE.md for more on this.
// HydrateFallback covers the brief window while a lazy route's code is
// being fetched, e.g. someone opening a link straight to /complaint/new.

// Exported separately from the router instance so tests can build an
// isolated `createMemoryRouter(routes, { initialEntries: [...] })` instead
// of sharing the one real browser router (and its real browser history).
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <HomePage />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/complaint/new',
    lazy: () =>
      import('@/features/customer-form/ComplaintFormPage').then((m) => ({
        Component: m.default,
      })),
    HydrateFallback: RouteLoadingFallback,
    errorElement: <ErrorPage />,
  },
  {
    path: '/complaint/success/:reference',
    lazy: () =>
      import('@/features/customer-form/ComplaintSuccessPage').then((m) => ({
        Component: m.default,
      })),
    HydrateFallback: RouteLoadingFallback,
    errorElement: <ErrorPage />,
  },
  {
    path: '/staff/login',
    lazy: () =>
      import('@/features/auth/StaffLoginPage').then((m) => ({ Component: m.default })),
    HydrateFallback: RouteLoadingFallback,
    errorElement: <ErrorPage />,
  },
  {
    element: (
      <ProtectedRoute>
        <StaffLayout />
      </ProtectedRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        path: '/staff/dashboard',
        lazy: () =>
          import('@/features/dashboard/DashboardPage').then((m) => ({
            Component: m.default,
          })),
        HydrateFallback: RouteLoadingFallback,
      },
      {
        path: '/staff/complaints/:id',
        lazy: () =>
          import('@/features/complaint-detail/ComplaintDetailPage').then((m) => ({
            Component: m.default,
          })),
        HydrateFallback: RouteLoadingFallback,
      },
      {
        path: '/staff/settings',
        lazy: () =>
          import('@/features/settings/SettingsPage').then((m) => ({
            Component: m.default,
          })),
        HydrateFallback: RouteLoadingFallback,
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
