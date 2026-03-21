import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile, GlobalSettings } from './types';
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import AdminDashboard from './components/AdminDashboard';
import ClassSelection from './components/ClassSelection';
import LoadingScreen from './components/LoadingScreen';
import { Loader2, GraduationCap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [minLoading, setMinLoading] = useState(true);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);

  useEffect(() => {
    const handleFirestoreError = (error: any, operationType: string, path: string | null) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
          isAnonymous: auth.currentUser?.isAnonymous,
          tenantId: auth.currentUser?.tenantId,
          providerInfo: auth.currentUser?.providerData.map(provider => ({
            providerId: provider.providerId,
            displayName: provider.displayName,
            email: provider.email,
            photoUrl: provider.photoURL
          })) || []
        },
        operationType,
        path
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
    };

    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setGlobalSettings(docSnap.data() as GlobalSettings);
      }
    }, (err) => {
      handleFirestoreError(err, 'get', 'settings/global');
    });

    const timer = setTimeout(() => {
      setMinLoading(false);
    }, 1500);

    return () => {
      unsubscribeSettings();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setUser(firebaseUser);
      
      if (firebaseUser) {
        const userId = firebaseUser.uid;
        const docRef = doc(db, 'users', userId);
        
        // Use onSnapshot for real-time updates (fixes name change bug)
        unsubscribeProfile = onSnapshot(docRef, async (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
            setLoading(false);
          } else {
            // Create new profile for first-time login
            const isAdmin = firebaseUser.email === 'rmahour113@gmail.com';
            const newProfile: UserProfile = {
              uid: userId,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || '',
              role: isAdmin ? 'admin' : 'student',
              purchasedCourses: [],
              status: 'active',
              createdAt: new Date().toISOString()
            };
            try {
              await setDoc(docRef, newProfile);
              // onSnapshot will trigger again with the new data
            } catch (err) {
              handleFirestoreError(err, 'create', `users/${userId}`);
            }
          }
        }, (err) => {
          handleFirestoreError(err, 'get', `users/${userId}`);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  function handleFirestoreError(error: any, operationType: string, path: string | null) {
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
        tenantId: auth.currentUser?.tenantId,
        providerInfo: auth.currentUser?.providerData.map(provider => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL
        })) || []
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }

  if (loading || minLoading) {
    return <LoadingScreen logoUrl={globalSettings?.logoUrl} />;
  }

  if (profile?.status === 'banned') {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-zinc-50 p-6 text-center">
        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
          <Loader2 className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-bold text-zinc-900 mb-2">Account Banned</h1>
        <p className="text-zinc-500 mb-8 max-w-xs">Your account has been suspended by the administrator. Please contact support if you believe this is a mistake.</p>
        <button 
          onClick={() => auth.signOut()}
          className="px-8 py-3 bg-zinc-900 text-white font-bold rounded-xl"
        >
          Sign Out
        </button>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route 
          path="/auth" 
          element={!user ? <AuthPage /> : <Navigate to="/" />} 
        />
        <Route 
          path="/" 
          element={
            user ? (
              profile ? (
                profile.role === 'admin' ? (
                  <AdminDashboard profile={profile} />
                ) : !profile.selectedClass ? (
                  <ClassSelection profile={profile} onClassSelected={(p) => setProfile(p)} />
                ) : (
                  <Dashboard profile={profile} />
                )
              ) : (
                <LoadingScreen logoUrl={globalSettings?.logoUrl} />
              )
            ) : (
              <Navigate to="/auth" />
            )
          } 
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}
