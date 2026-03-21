import React, { useEffect, useState, useRef } from 'react';
import { collection, query, where, getDocs, doc, updateDoc, arrayUnion, addDoc, serverTimestamp, onSnapshot, orderBy, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, Course, GlobalSettings, LiveSession, Rating } from '../types';
import LoadingScreen from './LoadingScreen';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut, 
  BookOpen, 
  Search, 
  CreditCard, 
  CheckCircle, 
  GraduationCap, 
  Sparkles, 
  ChevronRight, 
  Home, 
  User, 
  Play, 
  X, 
  Clock, 
  Star,
  Award,
  ArrowLeft,
  Radio,
  ExternalLink,
  Bell,
  ShieldCheck
} from 'lucide-react';

interface Props {
  profile: UserProfile;
}

type View = 'home' | 'my-courses' | 'profile' | 'course-details' | 'live';

const DEFAULT_LOGO = "https://cdn-icons-png.flaticon.com/512/3413/3413535.png";

export default function Dashboard({ profile }: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [activeView, setActiveView] = useState<View>('home');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCertificatesModal, setShowCertificatesModal] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [editName, setEditName] = useState(profile.displayName || '');
  const [editClass, setEditClass] = useState(profile.selectedClass || '10');
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const subjectsRef = useRef<HTMLDivElement>(null);
  const [courseRatings, setCourseRatings] = useState<Rating[]>([]);
  const [userRating, setUserRating] = useState<number>(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [shouldScrollToSubjects, setShouldScrollToSubjects] = useState(false);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings>({
    homeNotice: '',
    liveLink: '',
    isLive: false
  });

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const q = query(
          collection(db, 'courses'), 
          where('classLevel', '==', profile.selectedClass)
        );
        const querySnapshot = await getDocs(q);
        const fetchedCourses = querySnapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        } as Course));
        setCourses(fetchedCourses);
      } catch (err) {
        console.error("Error fetching courses:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();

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

    // Global Settings listener
    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setGlobalSettings(docSnap.data() as GlobalSettings);
      }
    }, (err) => {
      handleFirestoreError(err, 'get', 'settings/global');
    });

    // Live Sessions listener
    const liveQuery = query(collection(db, 'live_sessions'), orderBy('createdAt', 'desc'));
    const unsubscribeLive = onSnapshot(liveQuery, (snapshot) => {
      const liveData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LiveSession));
      setLiveSessions(liveData);
    }, (err) => {
      handleFirestoreError(err, 'get', 'live_sessions');
    });

    return () => {
      unsubscribeSettings();
      unsubscribeLive();
    };
  }, [profile.selectedClass]);

  const handleBuy = async (courseId: string) => {
    setBuying(courseId);
    setShowPaymentModal(true);
  };

  const confirmPayment = async () => {
    if (!selectedCourse) return;
    
    setProcessingPayment(true);
    try {
      const userRef = doc(db, 'users', profile.uid);
      await updateDoc(userRef, {
        purchasedCourses: arrayUnion(selectedCourse.id)
      });
      
      await addDoc(collection(db, 'purchases'), {
        userId: profile.uid,
        courseId: selectedCourse.id,
        amount: selectedCourse.price,
        timestamp: serverTimestamp()
      });

      setPaymentSuccess(true);
      setTimeout(() => {
        setShowPaymentModal(false);
        setPaymentSuccess(false);
        setActiveView('my-courses');
        setBuying(null);
      }, 2000);
    } catch (err) {
      console.error(err);
      alert('Payment failed. Please try again.');
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingProfile(true);
    try {
      const userRef = doc(db, 'users', profile.uid);
      await updateDoc(userRef, {
        displayName: editName,
        selectedClass: editClass
      });
      setShowEditModal(false);
      // No reload needed, App.tsx onSnapshot will update the profile prop
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingProfile(false);
    }
  };

  const myCourses = courses.filter(c => profile.purchasedCourses.includes(c.id));

  useEffect(() => {
    if (activeView === 'course-details' && selectedCourse) {
      const ratingsQuery = query(
        collection(db, 'ratings'),
        where('courseId', '==', selectedCourse.id),
        orderBy('timestamp', 'desc')
      );
      const unsubscribe = onSnapshot(ratingsQuery, (snapshot) => {
        const ratingsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Rating));
        setCourseRatings(ratingsData);
        
        const myRating = ratingsData.find(r => r.userId === profile.uid);
        if (myRating) {
          setUserRating(myRating.rating);
          setRatingComment(myRating.comment || '');
        } else {
          setUserRating(0);
          setRatingComment('');
        }
      });
      return () => unsubscribe();
    }
  }, [activeView, selectedCourse, profile.uid]);

  useEffect(() => {
    if (shouldScrollToSubjects && !selectedSubject && subjectsRef.current) {
      subjectsRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setShouldScrollToSubjects(false);
    }
  }, [shouldScrollToSubjects, selectedSubject]);

  const handleRateCourse = async () => {
    if (!selectedCourse || userRating === 0) return;
    setSubmittingRating(true);
    try {
      const ratingData = {
        userId: profile.uid,
        courseId: selectedCourse.id,
        rating: userRating,
        comment: ratingComment,
        timestamp: serverTimestamp(),
        userName: profile.displayName || profile.email
      };

      const existingRating = courseRatings.find(r => r.userId === profile.uid);
      if (existingRating) {
        await updateDoc(doc(db, 'ratings', existingRating.id), ratingData);
      } else {
        await addDoc(collection(db, 'ratings'), ratingData);
      }

      // Update course average rating (simplified for now, ideally use a cloud function or transaction)
      const newRatings = existingRating 
        ? courseRatings.map(r => r.userId === profile.uid ? { ...r, rating: userRating } : r)
        : [...courseRatings, { ...ratingData, id: 'temp' } as Rating];
      
      const total = newRatings.reduce((acc, curr) => acc + curr.rating, 0);
      const avg = total / newRatings.length;

      await updateDoc(doc(db, 'courses', selectedCourse.id), {
        averageRating: avg,
        ratingCount: newRatings.length
      });

    } catch (error) {
      console.error("Error rating course:", error);
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleDeleteRating = async () => {
    if (!selectedCourse) return;
    const existingRating = courseRatings.find(r => r.userId === profile.uid);
    if (!existingRating) return;

    setSubmittingRating(true);
    try {
      await deleteDoc(doc(db, 'ratings', existingRating.id));
      
      // Clear local states
      setUserRating(0);
      setRatingComment('');

      // Recalculate average rating
      const newRatings = courseRatings.filter(r => r.userId !== profile.uid);
      const total = newRatings.reduce((acc, curr) => acc + curr.rating, 0);
      const avg = newRatings.length > 0 ? total / newRatings.length : 0;

      await updateDoc(doc(db, 'courses', selectedCourse.id), {
        averageRating: avg,
        ratingCount: newRatings.length
      });
    } catch (error) {
      console.error("Error deleting rating:", error);
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) {
    return <LoadingScreen />;
  }

  const renderCourseCard = (course: Course, idx: number) => {
    const isPurchased = profile.purchasedCourses.includes(course.id);
    return (
      <motion.div
        key={course.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: idx * 0.1 }}
        onClick={() => {
          setSelectedCourse(course);
          setSelectedSubject(null);
          setActiveView('course-details');
          window.scrollTo(0, 0);
        }}
        className="group bg-white rounded-2xl md:rounded-3xl border border-zinc-200 overflow-hidden hover:shadow-2xl hover:shadow-accent/20 hover:border-primary transition-all flex flex-col cursor-pointer"
      >
        <div className="aspect-[16/10] bg-zinc-100 relative overflow-hidden">
          <img 
            src={course.thumbnail || `https://picsum.photos/seed/${course.id}/800/450`} 
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            referrerPolicy="no-referrer"
          />
          <div className="absolute top-2 left-2 md:top-3 md:left-3">
            <span className="px-2 py-0.5 md:px-2.5 md:py-1 bg-accent/90 backdrop-blur text-primary text-[8px] md:text-[10px] font-bold rounded-full uppercase tracking-wider">
              Class {course.classLevel}
            </span>
          </div>
        </div>
        
        <div className="p-3 md:p-5 flex-1 flex flex-col">
          <h3 className="text-sm md:text-lg font-bold text-zinc-900 mb-1 md:mb-2 group-hover:text-primary transition-colors line-clamp-1">{course.title}</h3>
          <p className="text-zinc-500 text-[10px] md:text-xs mb-2 md:mb-4 line-clamp-2 flex-1 leading-relaxed">{course.description}</p>
          
          <div className="flex items-center justify-between mt-auto pt-2 md:pt-4 border-t border-zinc-100">
            <div className="flex flex-col">
              <div className="flex items-center gap-1 text-amber-500 mb-0.5">
                <Star size={10} fill="currentColor" />
                <span className="text-[10px] font-bold">{course.averageRating?.toFixed(1) || '4.9'}</span>
              </div>
              <span className="text-zinc-400 text-[8px] md:text-[10px] font-medium uppercase tracking-wider">Price</span>
              <span className="text-sm md:text-xl font-bold text-zinc-900">₹{course.price}</span>
            </div>
            
            {isPurchased ? (
              <div className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2 py-1 md:px-3 md:py-2 rounded-lg md:rounded-xl text-[10px] md:text-sm">
                <CheckCircle size={12} className="md:w-4 md:h-4" />
                Enrolled
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-accent text-primary font-bold px-2 py-1 md:px-4 md:py-2 rounded-lg md:rounded-xl text-[10px] md:text-sm">
                View
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-50 pb-24">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {activeView === 'course-details' || activeView === 'course-learning' ? (
              <button 
                onClick={() => {
                  if (activeView === 'course-learning') {
                    if (selectedSubject) {
                      setSelectedSubject(null);
                    } else {
                      setActiveView('course-details');
                    }
                  } else {
                    setActiveView('home');
                  }
                }} 
                className="p-2 -ml-2 text-zinc-600"
              >
                <ArrowLeft size={24} />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-accent shadow-lg shadow-accent/20 overflow-hidden">
                <img src={globalSettings.logoUrl || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-contain p-1" referrerPolicy="no-referrer" />
              </div>
            )}
            <h1 className="text-lg font-bold text-primary tracking-tight">
              {activeView === 'home' ? 'Gyan Gosthi' : 
               activeView === 'my-courses' ? 'My Courses' : 
               activeView === 'profile' ? 'Profile' : 
               activeView === 'course-learning' ? (selectedSubject ? selectedSubject : 'Select Subject') :
               'Course Details'}
            </h1>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-accent rounded-full text-primary font-bold text-[10px]">
              <Sparkles size={12} />
              Class {profile.selectedClass}th
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {activeView === 'home' && (
          <div className="space-y-8">
            {/* Notice Banner */}
            {globalSettings.homeNotice && (
              <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-accent/10 border border-accent/20 p-4 rounded-3xl flex items-start gap-3"
              >
                <div className="w-8 h-8 rounded-xl bg-accent text-primary flex items-center justify-center shrink-0">
                  <Bell size={18} />
                </div>
                <div className="flex-1">
                  <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-0.5">Notice Board</p>
                  <p className="text-sm text-zinc-700 font-medium leading-relaxed">{globalSettings.homeNotice}</p>
                </div>
              </motion.div>
            )}

            <div className="mb-8">
              <h2 className="text-2xl font-bold text-zinc-900 mb-1">Hello, {profile.displayName || 'Learner'}!</h2>
              <p className="text-zinc-500 text-base">Your journey to academic excellence starts here.</p>
            </div>

            {/* Search */}
            <div className="relative mb-8">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
              <input 
                type="text" 
                placeholder="Search for courses..."
                className="w-full pl-11 pr-4 py-3.5 bg-white border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm text-sm"
              />
            </div>

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="h-48 md:h-72 bg-white rounded-2xl md:rounded-3xl animate-pulse border border-zinc-100" />
                ))}
              </div>
            ) : courses.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                {courses.map((course, idx) => renderCourseCard(course, idx))}
              </div>
            ) : (
              <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-zinc-300 px-6">
                <BookOpen size={40} className="mx-auto mb-4 text-zinc-300" />
                <h3 className="text-xl font-bold text-zinc-900 mb-2">No courses found</h3>
                <p className="text-zinc-500 mb-6 text-sm">Check back soon for new updates!</p>
              </div>
            )}
          </div>
        )}

        {activeView === 'my-courses' && (
          <div className="space-y-6">
            {myCourses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {myCourses.map((course, idx) => renderCourseCard(course, idx))}
              </div>
            ) : (
              <div className="text-center py-24 px-6">
                <div className="w-20 h-20 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-6 text-zinc-400">
                  <Play size={40} />
                </div>
                <h3 className="text-xl font-bold text-zinc-900 mb-2">No active courses</h3>
                <p className="text-zinc-500 mb-8 text-sm">Enroll in a course to start learning today!</p>
                <button 
                  onClick={() => setActiveView('home')}
                  className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-100"
                >
                  Explore Courses
                </button>
              </div>
            )}
          </div>
        )}

        {activeView === 'live' && (
          <div className="space-y-8">
            <div className="text-center py-8">
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${liveSessions.some(s => s.isLive && s.isPublished !== false) ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-zinc-100 text-zinc-400'}`}>
                <Radio size={40} />
              </div>
              <h2 className="text-3xl font-black text-zinc-900 mb-2">
                Live Classes
              </h2>
              <p className="text-zinc-500 max-w-xs mx-auto">
                Join ongoing sessions and learn with your teachers in real-time.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {liveSessions
                .filter(s => s.isPublished !== false)
                .filter(s => s.classLevel === 'All' || s.classLevel === profile.selectedClass)
                .map(session => (
                  <motion.div
                    key={session.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-6 rounded-[32px] border border-zinc-200 shadow-sm"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${session.isLive ? 'bg-red-50 text-red-600' : 'bg-zinc-50 text-zinc-400'}`}>
                          <Radio size={24} className={session.isLive ? 'animate-pulse' : ''} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-zinc-900">{session.title}</h4>
                            {session.isLive && (
                              <span className="px-1.5 py-0.5 bg-red-600 text-white text-[8px] font-black uppercase rounded">Live Now</span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500">Target: Class {session.classLevel}</p>
                        </div>
                      </div>
                    </div>
                    
                    {session.description && (
                      <p className="text-sm text-zinc-500 mb-4">{session.description}</p>
                    )}

                    {session.schedule && session.schedule.day && (
                      <div className="flex items-center gap-2 mb-6 p-3 bg-zinc-50 rounded-2xl border border-zinc-100">
                        <Clock size={16} className="text-zinc-400" />
                        <span className="text-sm font-bold text-zinc-600">{session.schedule.day} • {session.schedule.time}</span>
                      </div>
                    )}

                    {session.isLive ? (
                      <a 
                        href={session.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full bg-red-600 text-white font-bold py-4 rounded-2xl shadow-lg shadow-red-100 flex items-center justify-center gap-2"
                      >
                        Join Live Now
                        <ExternalLink size={20} />
                      </a>
                    ) : (
                      <div className="w-full bg-zinc-100 text-zinc-400 font-bold py-4 rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed">
                        Session Offline
                      </div>
                    )}
                  </motion.div>
                ))}
              {liveSessions.filter(s => s.isPublished !== false).filter(s => s.classLevel === 'All' || s.classLevel === profile.selectedClass).length === 0 && (
                <div className="text-center py-12 text-zinc-400">
                  <p className="text-sm">No live sessions scheduled for your class yet.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeView === 'profile' && (
          <div className="space-y-4 sm:space-y-6">
            <div className="bg-white rounded-3xl p-5 sm:p-8 border border-zinc-200 shadow-sm text-center">
              <div className="w-16 h-16 sm:w-24 sm:h-24 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4 text-indigo-600 text-xl sm:text-3xl font-bold">
                {profile.displayName?.[0] || profile.email[0].toUpperCase()}
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-zinc-900">{profile.displayName || 'Learner'}</h3>
              <p className="text-zinc-500 mb-4 sm:mb-6 text-sm sm:text-base">{profile.email}</p>
              
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="bg-zinc-50 p-3 sm:p-4 rounded-2xl border border-zinc-100">
                  <span className="block text-[10px] text-zinc-400 uppercase font-bold tracking-wider mb-0.5 sm:mb-1">Class</span>
                  <span className="text-lg sm:text-xl font-bold text-zinc-900">{profile.selectedClass}th</span>
                </div>
                <div className="bg-zinc-50 p-3 sm:p-4 rounded-2xl border border-zinc-100">
                  <span className="block text-[10px] text-zinc-400 uppercase font-bold tracking-wider mb-0.5 sm:mb-1">Courses</span>
                  <span className="text-lg sm:text-xl font-bold text-zinc-900">{profile.purchasedCourses.length}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
              <button 
                onClick={() => setShowEditModal(true)}
                className="w-full px-6 py-4 flex items-center justify-between hover:bg-zinc-50 transition-colors border-b border-zinc-100"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-500">
                    <User size={20} />
                  </div>
                  <span className="font-bold text-zinc-900">Edit Profile</span>
                </div>
                <ChevronRight size={20} className="text-zinc-300" />
              </button>
              <button 
                onClick={() => setShowCertificatesModal(true)}
                className="w-full px-6 py-4 flex items-center justify-between hover:bg-zinc-50 transition-colors border-b border-zinc-100"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-500">
                    <Award size={20} />
                  </div>
                  <span className="font-bold text-zinc-900">Certificates</span>
                </div>
                <ChevronRight size={20} className="text-zinc-300" />
              </button>
              <button 
                onClick={() => auth.signOut()}
                className="w-full px-6 py-4 flex items-center justify-between hover:bg-red-50 transition-colors text-red-600"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <LogOut size={20} />
                  </div>
                  <span className="font-bold">Sign Out</span>
                </div>
              </button>
            </div>
          </div>
        )}

        {activeView === 'course-details' && selectedCourse && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div className="aspect-video rounded-3xl overflow-hidden shadow-xl">
              <img 
                src={selectedCourse.thumbnail || `https://picsum.photos/seed/${selectedCourse.id}/800/450`} 
                alt={selectedCourse.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded-full">Class {selectedCourse.classLevel}th</span>
                <div className="flex items-center gap-1 text-amber-500">
                  <Star size={14} fill="currentColor" />
                  <span className="text-sm font-bold">{selectedCourse.averageRating?.toFixed(1) || '4.9'}</span>
                  <span className="text-[10px] text-zinc-400 font-medium">({selectedCourse.ratingCount || 0})</span>
                </div>
              </div>
              <h2 className="text-3xl font-bold text-zinc-900 mb-4">{selectedCourse.title}</h2>
              <p className="text-zinc-600 leading-relaxed mb-8">{selectedCourse.description}</p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="flex items-center gap-3 p-4 bg-white rounded-2xl border border-zinc-100">
                  <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center text-primary">
                    <Clock size={20} />
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-400 uppercase font-bold">Duration</span>
                    <span className="text-sm font-bold text-zinc-900">{selectedCourse.duration || '40+ Hours'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-white rounded-2xl border border-zinc-100">
                  <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center text-primary">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-400 uppercase font-bold">Validity</span>
                    <span className="text-sm font-bold text-zinc-900">{selectedCourse.validity || '1 Year'}</span>
                  </div>
                </div>
              </div>

              {profile.purchasedCourses.includes(selectedCourse.id) ? (
                <div className="mb-8">
                  <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100 flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4">
                      <Play size={32} />
                    </div>
                    <h3 className="text-xl font-bold text-zinc-900 mb-2">Ready to learn?</h3>
                    <p className="text-sm text-zinc-500 mb-6">Access all subjects and lectures for this course.</p>
                    <button 
                      onClick={() => {
                        setActiveView('course-learning');
                        setSelectedSubject(null);
                        window.scrollTo(0, 0);
                      }}
                      className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 transition-transform active:scale-95"
                    >
                      <Play size={20} />
                      Continue Learning
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {selectedCourse.videoUrl && (
                    <div className="mb-8">
                      <h3 className="text-lg font-bold text-zinc-900 mb-4">Course Introduction</h3>
                      <div className="aspect-video rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-200 shadow-sm">
                        {selectedCourse.videoUrl.includes('youtube.com') || selectedCourse.videoUrl.includes('youtu.be') ? (
                          <iframe 
                            src={selectedCourse.videoUrl.includes('v=') 
                              ? `https://www.youtube.com/embed/${selectedCourse.videoUrl.split('v=')[1].split('&')[0]}`
                              : `https://www.youtube.com/embed/${selectedCourse.videoUrl.split('/').pop()}`
                            }
                            className="w-full h-full"
                            allowFullScreen
                            title="Course Introduction"
                          />
                        ) : (
                          <video src={selectedCourse.videoUrl} controls className="w-full h-full object-contain" />
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Rating Section */}
              {profile.purchasedCourses.includes(selectedCourse.id) && (
                <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm mb-8">
                  <h3 className="text-lg font-bold text-zinc-900 mb-4">Rate this Course</h3>
                  <div className="flex items-center gap-2 mb-6">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => setUserRating(star)}
                        className={`p-1 transition-colors ${userRating >= star ? 'text-amber-500' : 'text-zinc-200'}`}
                      >
                        <Star size={32} fill={userRating >= star ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Share your experience with this course..."
                    className="w-full p-4 bg-zinc-50 border border-zinc-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary mb-4 min-h-[100px]"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleRateCourse}
                      disabled={submittingRating || userRating === 0}
                      className="flex-1 bg-primary text-accent font-bold py-3 rounded-xl disabled:opacity-50"
                    >
                      {submittingRating ? 'Submitting...' : 'Submit Review'}
                    </button>
                    {courseRatings.some(r => r.userId === profile.uid) && (
                      <button
                        onClick={handleDeleteRating}
                        disabled={submittingRating}
                        className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                        title="Remove My Rating"
                      >
                        <X size={20} />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Student Reviews */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-zinc-900">Student Reviews</h3>
                  <div className="flex items-center gap-1 text-amber-500">
                    <Star size={16} fill="currentColor" />
                    <span className="font-bold">{selectedCourse.averageRating?.toFixed(1) || '4.9'}</span>
                  </div>
                </div>
                
                <div className="space-y-4">
                  {courseRatings.length > 0 ? (
                    courseRatings.map((rating) => (
                      <div key={rating.id} className="p-4 bg-white rounded-2xl border border-zinc-100 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-accent/20 text-primary flex items-center justify-center font-bold">
                              {(rating.userName || 'A').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <span className="block text-sm font-bold text-zinc-900">{rating.userName || 'Anonymous'}</span>
                              <div className="flex items-center gap-1 text-amber-500">
                                {[...Array(5)].map((_, i) => (
                                  <Star key={i} size={10} fill={i < rating.rating ? 'currentColor' : 'none'} className={i < rating.rating ? '' : 'text-zinc-200'} />
                                ))}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] text-zinc-400 font-medium">
                            {rating.timestamp?.toDate().toLocaleDateString() || 'Recently'}
                          </span>
                        </div>
                        <p className="text-sm text-zinc-600 leading-relaxed">{rating.comment}</p>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-zinc-400 text-sm bg-white rounded-3xl border border-dashed border-zinc-200">
                      No reviews yet. Be the first to rate!
                    </div>
                  )}
                </div>
              </div>

              <div className="fixed bottom-20 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-zinc-200 z-30 sm:relative sm:bottom-0 sm:bg-white sm:p-6 sm:rounded-3xl sm:border sm:shadow-xl flex items-center justify-between gap-4 max-w-7xl mx-auto">
                {profile.purchasedCourses.includes(selectedCourse.id) ? (
                  <button 
                    onClick={() => {
                      setActiveView('course-learning');
                      setSelectedSubject(null);
                      window.scrollTo(0, 0);
                    }}
                    className="flex-1 bg-emerald-600 text-white font-bold py-3.5 sm:py-4 rounded-2xl shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 transition-transform active:scale-95"
                  >
                    <Play size={20} />
                    Continue Learning
                  </button>
                ) : (
                  <>
                    <div className="hidden sm:block">
                      <span className="block text-xs text-zinc-400 font-bold uppercase tracking-wider">Total Price</span>
                      <span className="text-2xl font-black text-zinc-900">₹{selectedCourse.price}</span>
                    </div>
                    <div className="sm:hidden">
                      <span className="text-xl font-black text-zinc-900">₹{selectedCourse.price}</span>
                    </div>
                    <button 
                      onClick={() => handleBuy(selectedCourse.id)}
                      className="flex-1 bg-primary text-accent font-bold py-3.5 sm:py-4 rounded-2xl shadow-lg shadow-accent/20 flex items-center justify-center gap-2"
                    >
                      <CreditCard size={20} />
                      Enroll Now
                    </button>
                  </>
                )}
              </div>
            </div>
            {/* Extra space for sticky button on mobile */}
            <div className="h-24 sm:hidden" />
          </motion.div>
        )}
        {activeView === 'course-learning' && selectedCourse && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {!selectedSubject ? (
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
                  <h2 className="text-xl font-bold text-zinc-900 mb-2">Select a Subject</h2>
                  <p className="text-sm text-zinc-500">Choose a subject to start watching lectures.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                  {selectedCourse.subjects?.map((sub, i) => (
                    <button 
                      key={i} 
                      onClick={() => {
                        setSelectedSubject(sub);
                        window.scrollTo(0, 0);
                      }}
                      className="flex items-center justify-between p-5 bg-white rounded-2xl border border-zinc-100 group hover:border-primary transition-all text-left shadow-sm"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-accent/20 text-primary flex items-center justify-center text-lg font-bold">
                          {i + 1}
                        </div>
                        <div>
                          <span className="block font-bold text-zinc-900 text-lg">{sub}</span>
                          <span className="text-xs text-zinc-400 font-medium uppercase tracking-wider">
                            {selectedCourse.lectures?.filter(l => l.subject === sub).length || 0} Lectures Available
                          </span>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-300 group-hover:bg-primary group-hover:text-white transition-all">
                        <ChevronRight size={20} />
                      </div>
                    </button>
                  ))}
                  {(!selectedCourse.subjects || selectedCourse.subjects.length === 0) && (
                    <div className="p-12 text-center text-zinc-400 text-sm bg-white rounded-3xl border border-dashed border-zinc-200">
                      No subjects added to this course yet.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-zinc-900 mb-1">{selectedSubject}</h2>
                    <p className="text-sm text-zinc-500">Watch your lectures below</p>
                  </div>
                  <button 
                    onClick={() => setSelectedSubject(null)}
                    className="p-3 bg-zinc-100 rounded-2xl text-zinc-600 hover:bg-zinc-200 transition-colors"
                  >
                    <ArrowLeft size={20} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {selectedCourse.lectures?.filter(l => l.subject === selectedSubject).map((lec, i) => (
                    <a 
                      key={lec.id} 
                      href={lec.videoUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-5 bg-white rounded-2xl border border-zinc-100 group hover:border-primary transition-all shadow-sm"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-primary/5 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                          <Play size={24} />
                        </div>
                        <div>
                          <span className="block font-bold text-zinc-900 text-base mb-0.5">{lec.title}</span>
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 bg-zinc-100 text-zinc-500 text-[10px] font-bold rounded uppercase">Lecture {i + 1}</span>
                            <span className="text-[10px] text-zinc-400 font-medium">{lec.duration || '15:00'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="hidden sm:block text-xs font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">Watch Now</span>
                        <ExternalLink size={20} className="text-zinc-300 group-hover:text-primary transition-colors" />
                      </div>
                    </a>
                  ))}
                  {(!selectedCourse.lectures || selectedCourse.lectures.filter(l => l.subject === selectedSubject).length === 0) && (
                    <div className="p-12 text-center text-zinc-400 text-sm bg-white rounded-3xl border border-dashed border-zinc-200">
                      No lectures added for this subject yet.
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-zinc-200 px-6 py-3 flex justify-around items-center z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <button 
          onClick={() => {
            setActiveView('home');
            setSelectedSubject(null);
          }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'home' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <Home size={24} />
          <span className="text-[10px] font-bold">Home</span>
        </button>
        <button 
          onClick={() => {
            setActiveView('my-courses');
            setSelectedSubject(null);
          }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'my-courses' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <BookOpen size={24} />
          <span className="text-[10px] font-bold">My Learning</span>
        </button>
        <button 
          onClick={() => setActiveView('live')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'live' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <div className="relative">
            <Radio size={24} />
            {globalSettings.isLive && (
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white animate-pulse" />
            )}
          </div>
          <span className="text-[10px] font-bold">Live</span>
        </button>
        <button 
          onClick={() => setActiveView('profile')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeView === 'profile' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <User size={24} />
          <span className="text-[10px] font-bold">Profile</span>
        </button>
      </nav>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !buying && setShowPaymentModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl"
            >
              <div className="w-12 h-1.5 bg-zinc-200 rounded-full mx-auto mb-8 sm:hidden" />
              
              {paymentSuccess ? (
                <div className="text-center py-8">
                  <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle size={48} />
                  </div>
                  <h3 className="text-2xl font-bold text-zinc-900 mb-2">Payment Successful!</h3>
                  <p className="text-zinc-500">Welcome to the course. Happy learning!</p>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-start mb-8">
                    <div>
                      <h3 className="text-2xl font-bold text-zinc-900">Checkout</h3>
                      <p className="text-zinc-500">Complete your enrollment</p>
                    </div>
                    <button onClick={() => setShowPaymentModal(false)} className="p-2 bg-zinc-100 rounded-full text-zinc-400">
                      <X size={20} />
                    </button>
                  </div>

                  <div className="bg-zinc-50 rounded-3xl p-6 mb-8 border border-zinc-100">
                    <div className="flex justify-between mb-4">
                      <span className="text-zinc-500">Course</span>
                      <span className="font-bold text-zinc-900">{selectedCourse?.title}</span>
                    </div>
                    <div className="flex justify-between mb-4">
                      <span className="text-zinc-500">Price</span>
                      <span className="font-bold text-zinc-900">₹{selectedCourse?.price}</span>
                    </div>
                    <div className="flex justify-between pt-4 border-t border-zinc-200">
                      <span className="font-bold text-zinc-900">Total</span>
                      <span className="text-2xl font-black text-primary">₹{selectedCourse?.price}</span>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    <div className="p-4 bg-white border-2 border-primary rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-accent/20 rounded-xl flex items-center justify-center text-primary">
                          <CreditCard size={20} />
                        </div>
                        <span className="font-bold text-zinc-900">Fake Payment Gateway</span>
                      </div>
                      <div className="w-5 h-5 rounded-full border-4 border-primary"></div>
                    </div>
                  </div>

                  <button 
                    onClick={confirmPayment}
                    disabled={processingPayment}
                    className="w-full bg-primary text-accent font-bold py-4 rounded-2xl shadow-lg shadow-accent/20 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {processingPayment ? 'Processing...' : `Pay ₹${selectedCourse?.price}`}
                  </button>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !updatingProfile && setShowEditModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-zinc-900">Edit Profile</h3>
                <button onClick={() => setShowEditModal(false)} className="p-2 bg-zinc-100 rounded-full text-zinc-400">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Full Name</label>
                  <input 
                    required
                    type="text" 
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Class</label>
                  <select 
                    value={editClass}
                    onChange={e => setEditClass(e.target.value as any)}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                  >
                    {['6', '7', '8', '9', '10', '11', '12'].map(l => <option key={l} value={l}>Class {l}th</option>)}
                  </select>
                </div>
                <button 
                  type="submit"
                  disabled={updatingProfile}
                  className="w-full bg-primary text-accent font-bold py-4 rounded-2xl shadow-lg shadow-accent/20 mt-4 disabled:opacity-50"
                >
                  {updatingProfile ? 'Updating...' : 'Save Changes'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Certificates Modal */}
      <AnimatePresence>
        {showCertificatesModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCertificatesModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-zinc-900">My Certificates</h3>
                <button onClick={() => setShowCertificatesModal(false)} className="p-2 bg-zinc-100 rounded-full text-zinc-400">
                  <X size={20} />
                </button>
              </div>

              <div className="py-12 text-center">
                <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-500">
                  <Award size={40} />
                </div>
                <p className="text-zinc-500">No certificates earned yet. Complete a course to receive your certificate!</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
