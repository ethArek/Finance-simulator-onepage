import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './style.css'
import App from './App'
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 3600000, gcTime: Infinity, networkMode: 'always', retry: 1 } },
})
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
)
