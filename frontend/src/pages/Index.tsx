import { useAuth } from '@/contexts/AuthContext';
import Auth from './Auth';
import Dashboard from './Dashboard';

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return <Dashboard />;
}