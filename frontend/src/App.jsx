
    import { useEffect } from 'react'
    import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

    import Navbar from './components/Navbar'
    import Footer from './components/Footer'
    import ProtectedRoute from './components/ProtectedRoute'

    import Home from './pages/Home'
    import CareerDetail from './pages/CareerDetail'
    import Careers from './pages/Careers'
    import Login from './pages/Login'
    import Register from './pages/Register'

    import Dashboard from './pages/Dashboard'
    import MyCareers from './pages/MyCareers'
    import SkillGap from './pages/SkillGap'
    import Roadmap from './pages/Roadmap'
    import Course from './pages/Course'
    import Certificates from './pages/Certificates'
    import Profile from './pages/Profile'
    import AdminDashboard from './pages/AdminDashboard'

    // Career Launchpad pages
    import InterviewPreparation from './pages/InterviewPreparation'
    import ProjectSuggestions from './pages/ProjectSuggestions'

    export default function App() {
      const { pathname, hash } = useLocation()

      // Smooth scroll to sections or top on page change.
      useEffect(() => {
        if (hash) {
          setTimeout(() => {
            document.querySelector(hash)?.scrollIntoView({
              behavior: 'smooth'
            })
          }, 80)
        } else {
          window.scrollTo(0, 0)
        }
      }, [pathname, hash])

      const isAdmin = pathname.startsWith('/admin')

      return (
        <>
          {!isAdmin && <Navbar />}

          <Routes>
            {/* Public Pages */}
            <Route path="/" element={<Home />} />

            {/* All available careers, including admin-added careers */}
            <Route path="/career-paths" element={<Careers />} />

            {/* Individual Career Details */}
            <Route path="/careers/:slug" element={<CareerDetail />} />

            {/* Login and Registration */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected User Pages */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/my-careers"
              element={
                <ProtectedRoute>
                  <MyCareers />
                </ProtectedRoute>
              }
            />

            <Route
              path="/skill-gap"
              element={
                <ProtectedRoute>
                  <SkillGap />
                </ProtectedRoute>
              }
            />

            <Route
              path="/roadmap"
              element={
                <ProtectedRoute>
                  <Roadmap />
                </ProtectedRoute>
              }
            />

            <Route
              path="/learn/:id"
              element={
                <ProtectedRoute>
                  <Course />
                </ProtectedRoute>
              }
            />

            <Route
              path="/certificates"
              element={
                <ProtectedRoute>
                  <Certificates />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />

            {/* Career Launchpad */}
            <Route
              path="/interview-preparation/:userCareerId"
              element={
                <ProtectedRoute>
                  <InterviewPreparation />
                </ProtectedRoute>
              }
            />

            <Route
              path="/project-suggestions/:userCareerId"
              element={
                <ProtectedRoute>
                  <ProjectSuggestions />
                </ProtectedRoute>
              }
            />

            {/* Admin Pages */}
            <Route
              path="/admin/login"
              element={<Navigate to="/login" replace />}
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Page Not Found */}
            <Route
              path="*"
              element={
                <div className="page text-center">
                  <h2>Page not found</h2>
                </div>
              }
            />
          </Routes>

          {!isAdmin && <Footer />}
        </>
      )
    }
