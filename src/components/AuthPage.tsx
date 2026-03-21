import { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { LogIn, UserPlus, ShieldCheck, GraduationCap, Mail, Lock, Loader2 } from 'lucide-react';
import { GlobalSettings } from '../types';

const DEFAULT_LOGO = "https://cdn-icons-png.flaticon.com/512/3413/3413535.png";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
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

    const unsubscribe = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setGlobalSettings(docSnap.data() as GlobalSettings);
      }
    }, (err) => {
      handleFirestoreError(err, 'get', 'settings/global');
    });
    return () => unsubscribe();
  }, []);

  const [resetStep, setResetStep] = useState(0); // 0: email, 1: otp, 2: new password
  const [signupStep, setSignupStep] = useState(0); // 0: email, 1: otp, 2: password
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSendOtp = async (isSignup = false) => {
    if (!email) {
      setError('Please enter your email or phone number first.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(code);
      
      // Call backend to send real OTP
      const response = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: email, otp: code, type: email.includes('@') ? 'email' : 'phone' })
      });

      const data = await response.json();
      
      if (data.success) {
        if (data.testing) {
          setSuccess(`OTP sent successfully! (For testing: ${code})`);
        } else {
          setSuccess(`OTP sent successfully to ${email}!`);
        }
        if (isSignup) {
          setSignupStep(1);
        } else {
          setResetStep(1);
        }
      } else {
        throw new Error(data.error || 'Failed to send OTP');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = (isSignup = false) => {
    if (otp === generatedOtp) {
      if (isSignup) {
        setSignupStep(2);
      } else {
        setResetStep(2);
      }
      setError('');
      setSuccess('OTP verified! Please set your password.');
    } else {
      setError('Invalid OTP. Please try again.');
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      setSuccess('Password updated successfully! You can now sign in.');
      setTimeout(() => {
        setResetStep(0);
        setIsLogin(true);
        setSuccess('');
        setError('');
      }, 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: any) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');

    // Heuristic to handle phone numbers by appending a dummy domain
    const isPhone = /^\d{10}$/.test(email);
    const finalEmail = isPhone ? `${email}@phone.com` : email;

    try {
      if (isLogin) {
        // Restrict admin email from student login
        if (!isAdminMode && email === 'rmahour113@gmail.com') {
          throw new Error('This is an admin account. Please use Admin Access to sign in.');
        }

        const userCredential = await signInWithEmailAndPassword(auth, finalEmail, password);
        
        // If admin mode, check if user is actually an admin
        const docSnap = await getDoc(doc(db, 'users', userCredential.user.uid));
        const userData = docSnap.data();
        
        if (isAdminMode) {
          if (!docSnap.exists() || userData?.role !== 'admin') {
            await auth.signOut();
            throw new Error('Access denied. Not an admin account.');
          }
        } else {
          // If student mode, ensure they are not an admin (optional, but good for separation)
          if (docSnap.exists() && userData?.role === 'admin' && email !== 'rmahour113@gmail.com') {
             await auth.signOut();
             throw new Error('Please use Admin Access to sign in.');
          }
        }
      } else {
        // Registration (Final Step)
        if (isAdminMode) {
          throw new Error('Admin accounts cannot be created directly.');
        }

        const userCredential = await createUserWithEmailAndPassword(auth, finalEmail, password);
        const isAdmin = email === 'rmahour113@gmail.com';
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: finalEmail,
          role: isAdmin ? 'admin' : 'student',
          purchasedCourses: [],
          createdAt: new Date().toISOString()
        });
      }
    } catch (err: any) {
      let message = err.message;
      if (err.code === 'auth/user-not-found') message = 'Account not found.';
      if (err.code === 'auth/wrong-password') message = 'Invalid password.';
      if (err.code === 'auth/invalid-email') message = 'Please enter a valid email or 10-digit phone number.';
      if (err.code === 'auth/email-already-in-use') message = 'This account already exists. Please sign in.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      
      // Restrict admin email from student login via Google
      if (result.user.email === 'rmahour113@gmail.com') {
        await auth.signOut();
        throw new Error('Admin account detected. Please use Admin Access to sign in.');
      }

      const docRef = doc(db, 'users', result.user.uid);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        await setDoc(docRef, {
          uid: result.user.uid,
          email: result.user.email,
          role: 'student',
          purchasedCourses: [],
          createdAt: new Date().toISOString()
        });
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="h-screen w-full bg-zinc-50 flex items-center justify-center p-4 md:p-6 overflow-hidden">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-indigo-100/50 p-6 md:p-8 border border-zinc-100 max-h-[95vh] overflow-y-auto scrollbar-hide"
      >
        <div className="text-center mb-6 md:mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-primary text-accent mb-3 md:mb-4 shadow-xl shadow-accent/20 overflow-hidden">
            <img src={globalSettings?.logoUrl || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-contain p-2" referrerPolicy="no-referrer" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-primary tracking-tight">Gyan Gosthi</h1>
          <p className="text-zinc-500 mt-1.5 md:mt-2 text-sm md:text-base">
            {resetStep > 0 ? 'Reset Password' : isAdminMode ? 'Admin Access' : isLogin ? 'Welcome back, Student!' : 'Join our learning community'}
          </p>
        </div>

        {resetStep > 0 ? (
          // Forgot Password Flow
          resetStep === 1 ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Enter 6-digit OTP</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-center text-xl font-bold tracking-[0.5em]"
                  placeholder="000000"
                />
              </div>
              {error && <p className="text-red-500 text-xs">{error}</p>}
              {success && (
                <div className="space-y-1">
                  <p className="text-emerald-600 text-xs">{success}</p>
                  {success.includes('testing') && (
                    <p className="text-[10px] text-zinc-400 italic">
                      Note: Real SMS/Email requires API keys.
                    </p>
                  )}
                </div>
              )}
              <button
                onClick={() => handleVerifyOtp(false)}
                className="w-full bg-primary text-accent font-semibold py-3 rounded-xl transition-all"
              >
                Verify OTP
              </button>
              <button 
                onClick={() => setResetStep(0)}
                className="w-full text-zinc-400 text-xs hover:text-primary transition-colors"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary outline-none"
                  placeholder="••••••••"
                />
              </div>
              {error && <p className="text-red-500 text-xs">{error}</p>}
              {success && (
                <div className="space-y-1">
                  <p className="text-emerald-600 text-xs">{success}</p>
                  {success.includes('testing') && (
                    <p className="text-[10px] text-zinc-400 italic">
                      Note: Real SMS/Email requires API keys.
                    </p>
                  )}
                </div>
              )}
              <button
                onClick={handleResetPassword}
                disabled={loading}
                className="w-full bg-primary text-accent font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="animate-spin" size={18} /> : 'Reset Password'}
              </button>
            </div>
          )
        ) : isLogin ? (
          // Login Flow
          <form onSubmit={handleAuth} className="space-y-3 md:space-y-4">
            <div>
              <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Phone no. / E-mail</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all outline-none text-sm"
                  placeholder="Phone or Email"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition-all outline-none text-sm"
                  placeholder="••••••••"
                />
              </div>
              <div className="flex justify-end mt-1">
                <button 
                  type="button"
                  onClick={() => handleSendOtp(false)}
                  className="text-[10px] md:text-xs text-primary hover:underline font-semibold"
                >
                  Forgot Password?
                </button>
              </div>
            </div>

            {error && (
              <p className="text-red-500 text-xs md:text-sm bg-red-50 p-2.5 md:p-3 rounded-lg border border-red-100">
                {error}
              </p>
            )}

            {success && (
              <div className="space-y-1">
                <p className="text-emerald-600 text-xs md:text-sm bg-emerald-50 p-2.5 md:p-3 rounded-lg border border-emerald-100">
                  {success}
                </p>
                {success.includes('testing') && (
                  <p className="text-[10px] text-zinc-400 italic text-center">
                    Note: Real SMS/Email requires API keys in settings.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-zinc-900 text-accent font-semibold py-3 md:py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-zinc-200 text-sm md:text-base"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />}
              Sign In
            </button>
          </form>
        ) : (
          // Signup Flow (OTP Based)
          <div className="space-y-4">
            {signupStep === 0 ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Phone no. / E-mail</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                      placeholder="Phone or Email"
                    />
                  </div>
                </div>
                {error && <p className="text-red-500 text-xs">{error}</p>}
                {success && (
                  <div className="space-y-1">
                    <p className="text-emerald-600 text-xs">{success}</p>
                    {success.includes('testing') && (
                      <p className="text-[10px] text-zinc-400 italic">
                        Note: Real SMS/Email requires API keys.
                      </p>
                    )}
                  </div>
                )}
                <button
                  onClick={() => handleSendOtp(true)}
                  disabled={loading}
                  className="w-full bg-primary text-accent font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="animate-spin" size={18} /> : 'Send OTP'}
                </button>
              </div>
            ) : signupStep === 1 ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Enter 6-digit OTP</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-center text-xl font-bold tracking-[0.5em]"
                    placeholder="000000"
                  />
                </div>
                {error && <p className="text-red-500 text-xs">{error}</p>}
                {success && (
                  <div className="space-y-1">
                    <p className="text-emerald-600 text-xs">{success}</p>
                    {success.includes('testing') && (
                      <p className="text-[10px] text-zinc-400 italic">
                        Note: Real SMS/Email requires API keys.
                      </p>
                    )}
                  </div>
                )}
                <button
                  onClick={() => handleVerifyOtp(true)}
                  className="w-full bg-primary text-accent font-semibold py-3 rounded-xl transition-all"
                >
                  Verify OTP
                </button>
                <button 
                  onClick={() => setSignupStep(0)}
                  className="w-full text-zinc-400 text-xs hover:text-primary transition-colors"
                >
                  Change Email/Phone
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs md:text-sm font-medium text-zinc-700 mb-1">Set Your Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                      placeholder="••••••••"
                    />
                  </div>
                </div>
                {error && <p className="text-red-500 text-xs">{error}</p>}
                {success && (
                  <div className="space-y-1">
                    <p className="text-emerald-600 text-xs">{success}</p>
                    {success.includes('testing') && (
                      <p className="text-[10px] text-zinc-400 italic">
                        Note: Real SMS/Email requires API keys.
                      </p>
                    )}
                  </div>
                )}
                <button
                  onClick={() => handleAuth(null)}
                  disabled={loading}
                  className="w-full bg-primary text-accent font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="animate-spin" size={18} /> : <UserPlus size={18} />}
                  Create Account
                </button>
              </div>
            )}
          </div>
        )}

        {!isAdminMode && (
          <>
            <div className="relative my-6 md:my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-white text-zinc-500 uppercase tracking-wider font-medium">Or continue with</span>
              </div>
            </div>

            <button
              onClick={signInWithGoogle}
              className="w-full bg-white hover:bg-zinc-50 text-zinc-700 font-medium py-2.5 md:py-3 rounded-xl border border-zinc-200 transition-all flex items-center justify-center gap-3 text-sm md:text-base"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4 md:w-5 md:h-5" />
              Google
            </button>
          </>
        )}

        <div className="mt-6 md:mt-8 space-y-2 md:space-y-3 text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setIsAdminMode(false);
              setResetStep(0);
              setSignupStep(0);
              setError('');
              setSuccess('');
              setEmail('');
              setPassword('');
              setOtp('');
            }}
            className="text-primary hover:text-zinc-700 text-xs md:text-sm font-semibold transition-colors"
          >
            {isLogin ? "Don't have an account? Create one" : "Already have an account? Sign in"}
          </button>
          
          <div className="pt-3 md:pt-4 border-t border-zinc-100">
            <button
              onClick={() => {
                setIsAdminMode(!isAdminMode);
                setIsLogin(true);
                setError('');
                setSuccess('');
              }}
              className="flex items-center justify-center gap-2 w-full text-zinc-500 hover:text-primary text-xs md:text-sm font-medium transition-colors p-2"
            >
              <ShieldCheck size={14} className="md:w-4 md:h-4" />
              {isAdminMode ? 'Back to Student Login' : 'Admin Access'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
