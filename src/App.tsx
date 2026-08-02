import { useEffect } from 'react'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { useRoute } from './site/router'
import { findSection } from './site/sections'

const SITE_NAME = '手積み麻雀の練習'

export default function App() {
  const slug = useRoute()
  const section = findSection(slug)

  useEffect(() => {
    document.title = section ? `${section.no} ${section.title} — ${SITE_NAME}` : SITE_NAME
    // 節を移動したら先頭から読ませる
    window.scrollTo({ top: 0 })
  }, [slug, section])

  const Page = section?.Page

  return <Layout current={slug}>{Page ? <Page /> : <Home />}</Layout>
}
