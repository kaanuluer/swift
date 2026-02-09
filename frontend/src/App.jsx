import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Layout from './Layout'
import Dashboard from './pages/Dashboard'
import Ingest from './pages/Ingest'
import Events from './pages/Events'
import Suspicious from './pages/Suspicious'
import Cases from './pages/Cases'
import CaseDetail from './pages/CaseDetail'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/ingest" element={<Ingest />} />
          <Route path="/events" element={<Events />} />
          <Route path="/suspicious" element={<Suspicious />} />
          <Route path="/cases" element={<Cases />} />
          <Route path="/cases/:caseId" element={<CaseDetail />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
