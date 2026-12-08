import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Footer from './components/Footer'
const Welcome = lazy(() => import('./pages/Welcome'))
const SectorSelect = lazy(() => import('./pages/SectorSelect'))
const DiagnosticDepth = lazy(() => import('./pages/DiagnosticDepth'))
const CompanyIntake = lazy(() => import('./pages/CompanyIntake'))
const Questionnaire = lazy(() => import('./pages/Questionnaire'))
const ReviewPage = lazy(() => import('./pages/ReviewPage'))
const Processing = lazy(() => import('./pages/Processing'))
const LeadGate = lazy(() => import('./pages/LeadGate'))
const ReportTransfer = lazy(() => import('./pages/ReportTransfer'))
const Report = lazy(() => import('./pages/Report'))
const Consultant = lazy(() => import('./pages/Consultant'))
const OfferSummary = lazy(() => import('./pages/OfferSummary'))
const PaymentSent = lazy(() => import('./pages/PaymentSent'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
import ErrorBoundary from './components/ErrorBoundary'

function App() {
  return (
    <BrowserRouter>
      <div dir="rtl" lang="ar" className="min-h-screen font-arabic">
        <ErrorBoundary>
          <Suspense fallback={<main className="grid min-h-[100dvh] place-items-center bg-[var(--bg)] text-[var(--text)]" dir="rtl" lang="ar"><p role="status">جارٍ تحميل صفحة BIK…</p></main>}>
            <Routes>
              <Route path="/" element={<Welcome />} />
              <Route path="/sector-select" element={<SectorSelect />} />
              <Route path="/diagnostic-depth" element={<DiagnosticDepth />} />
              <Route path="/company-intake" element={<CompanyIntake />} />
              <Route path="/questionnaire" element={<Questionnaire />} />
              <Route path="/review/:page" element={<ReviewPage />} />
              <Route path="/processing" element={<Processing />} />
              <Route path="/lead-gate" element={<LeadGate />} />
              <Route path="/report-transfer" element={<ReportTransfer />} />
              <Route path="/report" element={<Report />} />
              <Route path="/consultant" element={<Consultant />} />
              <Route path="/offer-summary/:offerKey" element={<OfferSummary />} />
              <Route path="/payment-sent" element={<PaymentSent />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/admin" element={<Navigate to="/" replace />} />
              <Route path="/admin-bik-dashboard-2025" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
        <Footer />
      </div>
    </BrowserRouter>
  )
}

export default App
