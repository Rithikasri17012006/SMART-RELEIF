import React, { useState } from 'react';
import { useAuth } from './hooks/useAuth';
import Header from './components/Header';
import HomePage from './components/HomePage';
import DisasterList from './components/DisasterList';
import DonationModal from './components/DonationModal';
import ImpactDashboard from './components/ImpactDashboard';
import TransparencyLedger from './components/TransparencyLedger';
import USSDSimulator from './components/USSDSimulator';
import EducationPage from './components/EducationPage';
import AuthModal from './components/AuthModal';
import AdminPanel from './components/AdminPanel';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
}

function App() {
  const { user, profile, signIn, signOut, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState('home');
  const [isDonationModalOpen, setIsDonationModalOpen] = useState(false);
  const [selectedDisasterId, setSelectedDisasterId] = useState('');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const handleNavigate = (page: string) => {
    setCurrentPage(page);
  };

  const handleDonate = (disasterId: string) => {
    setSelectedDisasterId(disasterId);
    setIsDonationModalOpen(true);
  };

  const handleDonationComplete = (donation: any) => {
    console.log('Donation completed:', donation);
    // In a real app, this would update the backend
  };


  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage onNavigate={handleNavigate} onDonate={handleDonate} />;
      case 'disasters':
        return <DisasterList onDonate={handleDonate} onNavigate={handleNavigate} />;
      case 'impact':
        return <ImpactDashboard />;
      case 'transparency':
        return <TransparencyLedger />;
      case 'ussd':
        return <USSDSimulator />;
      case 'education':
        return <EducationPage />;
      case 'admin':
        return <AdminPanel />;
      default:
        return <HomePage onNavigate={handleNavigate} onDonate={handleDonate} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        currentPage={currentPage}
        onNavigate={handleNavigate}
        user={profile}
        onLogin={() => setIsAuthModalOpen(true)}
        onLogout={signOut}
      />
      
      {renderCurrentPage()}
      
      <DonationModal
        isOpen={isDonationModalOpen}
        onClose={() => setIsDonationModalOpen(false)}
        disasterId={selectedDisasterId}
        onDonationComplete={handleDonationComplete}
        user={profile}
      />
      
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLogin={async (email: string, password: string) => {
          await signIn(email, password);
          setIsAuthModalOpen(false);
        }}
      />
    </div>
  );
}

export default App;