import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { PresenceProvider } from '@/contexts/PresenceContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { HomePage } from '@/pages/HomePage';
import { LoginPage, RegisterPage, ResetPasswordPage } from '@/pages/AuthPages';
import { ComposePage } from '@/pages/ComposePage';
import { SharePage } from '@/pages/SharePage';
import { OpenLookupPage } from '@/pages/OpenLookupPage';
import { LetterViewPage } from '@/pages/LetterViewPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AdminPage } from '@/pages/AdminPage';
import { LiveAnalyticsPage } from '@/pages/LiveAnalyticsPage';
import { initNativeBridge } from '@/lib/nativeBridge';

function AppShell() {
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    return initNativeBridge(
      (deepPath) => {
        navigate(deepPath);
      },
      (connected) => {
        setIsOnline(connected);
      }
    );
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar isOnline={isOnline} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/compose" element={<ComposePage />} />
          <Route path="/share/:slug" element={<SharePage />} />
          <Route path="/open" element={<OpenLookupPage />} />
          <Route path="/letter/:slug" element={<LetterViewPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/analytics" element={<LiveAnalyticsPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PresenceProvider>
          <AppShell />
        </PresenceProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
