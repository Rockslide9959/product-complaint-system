import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'
import { useStaffAuth } from './useStaffAuth'
import type { StaffAuthState } from './staffAuthContextCore'

vi.mock('./useStaffAuth', () => ({
  useStaffAuth: vi.fn(),
}))

const mockedUseStaffAuth = vi.mocked(useStaffAuth)

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/staff/dashboard']}>
      <Routes>
        <Route path="/staff/login" element={<div>Login page</div>} />
        <Route
          path="/staff/dashboard"
          element={
            <ProtectedRoute>
              <div>Secret dashboard content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

function stateWith(overrides: Partial<StaffAuthState>): StaffAuthState {
  return {
    status: 'loading',
    firebaseUser: null,
    staffProfile: null,
    deniedReason: null,
    ...overrides,
  }
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    mockedUseStaffAuth.mockReset()
  })

  it('shows a loading state while auth is resolving, without rendering children', () => {
    mockedUseStaffAuth.mockReturnValue(stateWith({ status: 'loading' }))
    renderProtectedRoute()
    expect(screen.getByText(/checking your session/i)).toBeInTheDocument()
    expect(screen.queryByText('Secret dashboard content')).not.toBeInTheDocument()
  })

  it('redirects to /staff/login when signed out', () => {
    mockedUseStaffAuth.mockReturnValue(stateWith({ status: 'signed-out' }))
    renderProtectedRoute()
    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Secret dashboard content')).not.toBeInTheDocument()
  })

  it('renders protected content once authorized', () => {
    mockedUseStaffAuth.mockReturnValue(stateWith({ status: 'authorized' }))
    renderProtectedRoute()
    expect(screen.getByText('Secret dashboard content')).toBeInTheDocument()
  })
})
