import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Room from './pages/Room';
import MovieDetail from './pages/MovieDetail';
import Profile from './pages/Profile';
import Lobby from './pages/Lobby';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import Admin from './pages/Admin';
import AdminLogin from './pages/AdminLogin';
import Watch from './pages/Watch';
import { AuthProvider } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import { HelmetProvider } from 'react-helmet-async';
import VisitorTracker from './components/VisitorTracker';

function App() {
  return (
    <HelmetProvider>
      <AuthProvider>
        <VisitorTracker />
        <BrowserRouter>
          <Toaster position="top-right" />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/lobby" element={<Lobby />} />
            <Route path="/movie/:slug" element={<MovieDetail />} />
            <Route path="/room/:roomId" element={<Room />} />
            <Route path="/watch/:slug" element={<Watch />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

export default App;
