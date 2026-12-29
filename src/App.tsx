import { useEffect, type ReactNode } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Layout } from './components/layout/Layout'
import { routes } from './routes'

function Page({ title, children }: { title: string; children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = `${title} | صنايعي`
    window.scrollTo(0, 0)
  }, [title, pathname])
  return children
}

export function App() {
  return (
    <Layout>
      <Routes>
        {routes.map((r) => (
          <Route key={r.path} path={r.path} element={<Page key={r.path} title={r.title}>{r.element}</Page>} />
        ))}
      </Routes>
    </Layout>
  )
}
