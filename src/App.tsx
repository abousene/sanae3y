import { useEffect } from 'react'
import { Layout } from './components/layout/Layout'
import { usePath } from './lib/router'
import { notFound, routes } from './routes'

export function App() {
  const path = usePath()
  const route = Object.hasOwn(routes, path) ? routes[path] : notFound

  useEffect(() => {
    document.title = `${route.title} | صنايعي`
  }, [route])

  return <Layout>{route.element}</Layout>
}
