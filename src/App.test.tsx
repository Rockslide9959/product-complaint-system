import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { routes } from './router'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}

describe('App routing', () => {
  it('renders the home page at /', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: /start a complaint/i })).toBeInTheDocument()
  })

  it('renders the not-found page for an unknown route', () => {
    renderAt('/does-not-exist')
    expect(screen.getByText(/page not found/i)).toBeInTheDocument()
  })
})
