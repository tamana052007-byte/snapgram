import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import PasswordResetPage from './pages/PasswordResetPage.jsx';
import Feed from './pages/Feed.jsx';
import Explore from './pages/Explore.jsx';
import Reels from './pages/Reels.jsx';
import Profile from './pages/Profile.jsx';
import Create from './pages/Create.jsx';
import Saved from './pages/Saved.jsx';
import Admin from './pages/Admin.jsx';
import Messages from './pages/Messages.jsx';
import Settings from './pages/Settings.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import StoryArchive from './pages/StoryArchive.jsx';
import Search from './pages/Search.jsx';
import Notifications from './pages/Notifications.jsx';
import PostLibrary from './pages/PostLibrary.jsx';

function Loading() {
  return <div className="loading-screen"><span className="spinner" /> Finding your people...</div>;
}

function Private({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return user ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { user } = useAuth();
  return user?.role === 'admin' ? children : <Navigate to="/" replace />;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return (
    <Routes>
      <Route path="/" element={user ? <Layout /> : <Landing />}>
        <Route index element={user ? <Feed /> : <Landing />} />
        <Route path="reels" element={<Private><Reels /></Private>} />
        <Route path="create" element={<Private><Create /></Private>} />
        <Route path="saved" element={<Private><Saved /></Private>} />
        <Route path="search" element={<Private><Search /></Private>} />
        <Route path="notifications" element={<Private><Notifications /></Private>} />
        <Route path="archive" element={<Private><StoryArchive /></Private>} />
        <Route path="posts/library" element={<Private><PostLibrary /></Private>} />
        <Route path="messages" element={<Private><Messages /></Private>} />
        <Route path="messages/groups/:groupId" element={<Private><Messages /></Private>} />
        <Route path="messages/:username" element={<Private><Messages /></Private>} />
        <Route path="profile/:username" element={<Private><Profile /></Private>} />
        <Route path="admin" element={<Private><AdminRoute><Admin /></AdminRoute></Private>} />
      </Route>
      <Route path="/explore" element={user ? <Layout><Explore /></Layout> : <Explore />} />
      <Route path="/settings" element={<Private><Layout><Settings /></Layout></Private>} />
      <Route path="/privacy" element={user ? <Layout><PrivacyPolicy /></Layout> : <PrivacyPolicy />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage mode="register" />} />
      <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <PasswordResetPage />} />
      <Route path="/reset-password/:token" element={user ? <Navigate to="/" replace /> : <PasswordResetPage reset />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
