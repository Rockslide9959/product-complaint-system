import { RouterProvider } from 'react-router-dom'
import { StaffAuthProvider } from '@/features/auth/StaffAuthContext'
import { router } from './router'

function App() {
  return (
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>
  )
}

export default App
