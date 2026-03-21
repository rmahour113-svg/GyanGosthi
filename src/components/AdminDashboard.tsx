import React, { useEffect, useState } from 'react';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, query, orderBy, onSnapshot, where, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Course, UserProfile, ClassLevel, Purchase, GlobalSettings, LiveSession } from '../types';
import LoadingScreen from './LoadingScreen';
import { 
  Plus, 
  Trash2, 
  LogOut, 
  LayoutDashboard, 
  BookOpen, 
  Users, 
  CreditCard, 
  ChevronRight, 
  Search, 
  MoreVertical,
  TrendingUp,
  UserCheck,
  IndianRupee,
  GraduationCap,
  X,
  Loader2,
  Settings,
  Radio,
  Bell,
  ExternalLink,
  Play,
  Clock,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Props {
  profile: UserProfile;
}

type Tab = 'dashboard' | 'courses' | 'students' | 'payments' | 'settings' | 'live';

const DEFAULT_LOGO = "https://cdn-icons-png.flaticon.com/512/3413/3413535.png";

export default function AdminDashboard({ profile }: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [payments, setPayments] = useState<Purchase[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [adding, setAdding] = useState(false);
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings>({
    homeNotice: '',
    logoUrl: ''
  });
  const [updatingSettings, setUpdatingSettings] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  
  const [newCourse, setNewCourse] = useState({
    title: '',
    description: '',
    price: 0,
    classLevel: '10' as ClassLevel,
    thumbnail: '',
    duration: '',
    validity: '',
    subjects: [] as string[],
    videoUrl: '',
    lectures: [] as { id: string; title: string; videoUrl: string }[]
  });

  const [subjectInput, setSubjectInput] = useState('');
  const [lectureInput, setLectureInput] = useState({ title: '', videoUrl: '', subject: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [editingLive, setEditingLive] = useState<LiveSession | null>(null);
  const [newLive, setNewLive] = useState({
    title: '',
    description: '',
    link: '',
    classLevel: 'All' as ClassLevel | 'All',
    isLive: false,
    isPublished: true,
    schedule: {
      day: '',
      time: ''
    }
  });
  const [addingLive, setAddingLive] = useState(false);
  const [selectedPaymentClass, setSelectedPaymentClass] = useState<ClassLevel | 'All'>('All');

  const classes: ClassLevel[] = ['6', '7', '8', '9', '10', '11', '12'];

  useEffect(() => {
    setLoading(true);
    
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

    // Courses listener
    const coursesQuery = query(collection(db, 'courses'));
    const unsubscribeCourses = onSnapshot(coursesQuery, (snapshot) => {
      const coursesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));
      setCourses(coursesData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, 'get', 'courses');
      setLoading(false);
    });

    // Students listener
    const studentsQuery = query(collection(db, 'users'), where('role', '==', 'student'));
    const unsubscribeStudents = onSnapshot(studentsQuery, (snapshot) => {
      const studentsData = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setStudents(studentsData);
    }, (error) => {
      handleFirestoreError(error, 'get', 'users');
    });

    // Payments listener
    const paymentsQuery = query(collection(db, 'purchases'), orderBy('timestamp', 'desc'));
    const unsubscribePayments = onSnapshot(paymentsQuery, (snapshot) => {
      const paymentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Purchase));
      setPayments(paymentsData);
    }, (error) => {
      handleFirestoreError(error, 'get', 'purchases');
    });

    // Global Settings listener
    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setGlobalSettings(docSnap.data() as GlobalSettings);
      }
    }, (error) => {
      handleFirestoreError(error, 'get', 'settings/global');
    });

    // Live Sessions listener
    const liveQuery = query(collection(db, 'live_sessions'), orderBy('createdAt', 'desc'));
    const unsubscribeLive = onSnapshot(liveQuery, (snapshot) => {
      const liveData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LiveSession));
      setLiveSessions(liveData);
    }, (error) => {
      handleFirestoreError(error, 'get', 'live_sessions');
    });

    return () => {
      unsubscribeCourses();
      unsubscribeStudents();
      unsubscribePayments();
      unsubscribeSettings();
      unsubscribeLive();
    };
  }, []);

  const handleAddLive = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingLive(true);
    try {
      if (editingLive) {
        await updateDoc(doc(db, 'live_sessions', editingLive.id), {
          ...newLive
        });
        setEditingLive(null);
      } else {
        await addDoc(collection(db, 'live_sessions'), {
          ...newLive,
          createdAt: new Date().toISOString()
        });
      }
      setShowLiveModal(false);
      setNewLive({ 
        title: '', 
        description: '', 
        link: '', 
        classLevel: 'All', 
        isLive: false,
        isPublished: true,
        schedule: { day: '', time: '' }
      });
    } catch (err) {
      console.error(err);
      alert('Error saving live session.');
    } finally {
      setAddingLive(false);
    }
  };

  const toggleLiveStatus = async (session: LiveSession) => {
    try {
      await updateDoc(doc(db, 'live_sessions', session.id), {
        isLive: !session.isLive
      });
    } catch (err) {
      console.error(err);
      alert('Error toggling live status.');
    }
  };

  const deleteLiveSession = async (id: string) => {
    setConfirmAction({
      title: 'Delete Live Session',
      message: 'Are you sure you want to delete this live session?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'live_sessions', id));
          setConfirmAction(null);
        } catch (err) {
          console.error(err);
          alert('Error deleting session.');
        }
      }
    });
  };

  const startEditingLive = (session: LiveSession) => {
    setEditingLive(session);
    setNewLive({
      title: session.title,
      description: session.description || '',
      link: session.link,
      classLevel: session.classLevel || 'All',
      isLive: session.isLive,
      isPublished: session.isPublished ?? true,
      schedule: session.schedule || { day: '', time: '' }
    });
    setShowLiveModal(true);
  };

  const togglePublishStatus = async (session: LiveSession) => {
    try {
      await updateDoc(doc(db, 'live_sessions', session.id), {
        isPublished: !(session.isPublished ?? true)
      });
    } catch (err) {
      console.error(err);
      alert('Error toggling publish status.');
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      if (editingCourse) {
        await updateDoc(doc(db, 'courses', editingCourse.id), {
          ...newCourse,
          thumbnail: newCourse.thumbnail || `https://picsum.photos/seed/${editingCourse.id}/800/450`
        });
        setEditingCourse(null);
      } else {
        await addDoc(collection(db, 'courses'), {
          ...newCourse,
          thumbnail: newCourse.thumbnail || `https://picsum.photos/seed/${Date.now()}/800/450`
        });
      }
      setShowAddModal(false);
      setNewCourse({ 
        title: '', 
        description: '', 
        price: 0, 
        classLevel: '10', 
        thumbnail: '',
        duration: '',
        validity: '',
        subjects: [],
        videoUrl: '',
        lectures: []
      });
    } catch (err) {
      console.error(err);
      alert('Error saving course. Please try again.');
    } finally {
      setAdding(false);
    }
  };

  const startEditing = (course: Course) => {
    setEditingCourse(course);
    setNewCourse({
      title: course.title,
      description: course.description,
      price: course.price,
      classLevel: course.classLevel,
      thumbnail: course.thumbnail || '',
      duration: course.duration || '',
      validity: course.validity || '',
      subjects: course.subjects || [],
      videoUrl: course.videoUrl || '',
      lectures: course.lectures || []
    });
    setShowAddModal(true);
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), globalSettings);
      alert('Settings updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Error updating settings.');
    } finally {
      setUpdatingSettings(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) { // 1MB limit
        alert('Logo size should be less than 1MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setGlobalSettings({ ...globalSettings, logoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) { // 1MB limit
        alert('Image size should be less than 1MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewCourse({ ...newCourse, thumbnail: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const addSubject = () => {
    if (subjectInput.trim()) {
      setNewCourse({
        ...newCourse,
        subjects: [...newCourse.subjects, subjectInput.trim()]
      });
      setSubjectInput('');
    }
  };

  const removeSubject = (index: number) => {
    setNewCourse({
      ...newCourse,
      subjects: newCourse.subjects.filter((_, i) => i !== index)
    });
  };

  const addLecture = () => {
    if (lectureInput.title.trim() && lectureInput.videoUrl.trim()) {
      setNewCourse({
        ...newCourse,
        lectures: [
          ...(newCourse.lectures || []),
          { id: Date.now().toString(), ...lectureInput }
        ]
      });
      setLectureInput({ title: '', videoUrl: '', subject: lectureInput.subject });
    }
  };

  const removeLecture = (index: number) => {
    setNewCourse({
      ...newCourse,
      lectures: (newCourse.lectures || []).filter((_, i) => i !== index)
    });
  };

  const handleDeleteCourse = async (id: string) => {
    setConfirmAction({
      title: 'Delete Course',
      message: 'Are you sure you want to delete this course?',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'courses', id));
          setConfirmAction(null);
        } catch (err) {
          console.error(err);
          alert('Error deleting course.');
        }
      }
    });
  };

  const handleToggleBan = async (student: UserProfile) => {
    const newStatus = student.status === 'banned' ? 'active' : 'banned';
    setConfirmAction({
      title: `${newStatus === 'banned' ? 'Ban' : 'Unban'} Student`,
      message: `Are you sure you want to ${newStatus === 'banned' ? 'ban' : 'unban'} this student?`,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', student.uid), {
            status: newStatus
          });
          setConfirmAction(null);
        } catch (err) {
          console.error(err);
          alert('Error updating student status.');
        }
      }
    });
  };

  const handleDeleteStudent = async (uid: string) => {
    setConfirmAction({
      title: 'Delete Student',
      message: 'Are you sure you want to delete this student? This action cannot be undone.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'users', uid));
          setConfirmAction(null);
        } catch (err) {
          console.error(err);
          alert('Error deleting student.');
        }
      }
    });
  };

  const filteredStudents = students.filter(s => 
    (s.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
     s.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const stats = {
    totalRevenue: payments.reduce((acc, p) => acc + (p.amount || 0), 0),
    totalStudents: students.length,
    totalCourses: courses.length,
    activeEnrollments: payments.length
  };

  if (loading && activeTab === 'dashboard') {
    return <LoadingScreen />;
  }

  return (
    <div className="min-h-screen bg-zinc-50 pb-24">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-accent shadow-lg shadow-accent/20 overflow-hidden">
              <img src={globalSettings.logoUrl || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-contain p-1" referrerPolicy="no-referrer" />
            </div>
            <h1 className="text-lg font-bold text-primary tracking-tight">Admin Panel</h1>
          </div>
          
          <button 
            onClick={() => auth.signOut()}
            className="p-2 text-zinc-400 hover:text-red-600 transition-colors"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm"
              >
                <div className="w-10 h-10 rounded-2xl bg-primary/5 flex items-center justify-center text-primary mb-3">
                  <IndianRupee size={20} />
                </div>
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Revenue</span>
                <h3 className="text-xl font-black text-primary">₹{stats.totalRevenue}</h3>
              </motion.div>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm"
              >
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-3">
                  <UserCheck size={20} />
                </div>
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Students</span>
                <h3 className="text-xl font-black text-zinc-900">{stats.totalStudents}</h3>
              </motion.div>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm"
              >
                <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 mb-3">
                  <BookOpen size={20} />
                </div>
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Courses</span>
                <h3 className="text-xl font-black text-zinc-900">{stats.totalCourses}</h3>
              </motion.div>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm"
              >
                <div className="w-10 h-10 rounded-2xl bg-purple-50 flex items-center justify-center text-purple-600 mb-3">
                  <TrendingUp size={20} />
                </div>
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Enrollments</span>
                <h3 className="text-xl font-black text-zinc-900">{stats.activeEnrollments}</h3>
              </motion.div>
            </div>

            <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
                <h3 className="font-bold text-zinc-900">Recent Students</h3>
                <button onClick={() => setActiveTab('students')} className="text-indigo-600 text-xs font-bold">View All</button>
              </div>
              <div className="divide-y divide-zinc-100">
                {students.slice(0, 5).map(student => (
                  <div key={student.uid} className="px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 font-bold">
                        {student.displayName?.[0] || student.email[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-zinc-900 text-sm">{student.displayName || 'Learner'}</p>
                        <p className="text-xs text-zinc-400">Class {student.selectedClass}th</p>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-zinc-300" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-zinc-900">Courses</h2>
              <button 
                onClick={() => setShowAddModal(true)}
                className="w-10 h-10 bg-primary text-accent rounded-2xl flex items-center justify-center shadow-lg shadow-accent/20"
              >
                <Plus size={24} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {courses.map(course => (
                <motion.div 
                  layout
                  key={course.id} 
                  className="bg-white p-4 rounded-3xl border border-zinc-200 flex items-center gap-4"
                >
                  <img 
                    src={course.thumbnail || `https://picsum.photos/seed/${course.id}/200/200`} 
                    className="w-20 h-20 rounded-2xl object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-zinc-900 truncate">{course.title}</h4>
                    <p className="text-xs text-zinc-400 mb-2">Class {course.classLevel}th • ₹{course.price}</p>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-accent text-primary text-[10px] font-bold rounded-full">
                        {students.filter(s => s.purchasedCourses?.includes(course.id)).length} Enrolled
                      </span>
                      {course.subjects && course.subjects.length > 0 && (
                        <span className="px-2 py-0.5 bg-zinc-100 text-zinc-600 text-[10px] font-bold rounded-full">
                          {course.subjects.length} Subjects
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => startEditing(course)}
                      className="p-2 text-zinc-300 hover:text-primary transition-colors"
                    >
                      <MoreVertical size={20} />
                    </button>
                    <button 
                      onClick={() => handleDeleteCourse(course.id)}
                      className="p-2 text-zinc-300 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'students' && (
          <div className="space-y-6">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
              <input 
                type="text" 
                placeholder="Search students..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-white border border-zinc-200 rounded-2xl outline-none text-sm"
              />
            </div>

            <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="divide-y divide-zinc-100">
                {filteredStudents.map(student => (
                  <div key={student.uid} className="px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold border ${student.status === 'banned' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-zinc-50 text-indigo-600 border-zinc-100'}`}>
                        {student.displayName?.[0] || student.email[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-zinc-900">{student.displayName || 'Learner'}</p>
                          {student.status === 'banned' && (
                            <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-[8px] font-black uppercase rounded">Banned</span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500">{student.email}</p>
                        <div className="flex gap-2 mt-1">
                          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">Class {student.selectedClass}th</span>
                          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{student.purchasedCourses?.length || 0} Courses</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleToggleBan(student)}
                        className={`p-2 rounded-xl transition-colors ${student.status === 'banned' ? 'text-emerald-600 hover:bg-emerald-50' : 'text-amber-600 hover:bg-amber-50'}`}
                        title={student.status === 'banned' ? 'Unban' : 'Ban'}
                      >
                        <UserCheck size={20} />
                      </button>
                      <button 
                        onClick={() => handleDeleteStudent(student.uid)}
                        className="p-2 text-zinc-300 hover:text-red-600 transition-colors"
                        title="Delete Student"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                ))}
                {filteredStudents.length === 0 && (
                  <div className="p-12 text-center text-zinc-400 text-sm">No students found matching your search.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-zinc-900">Payments</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Filter Class:</span>
                <select 
                  value={selectedPaymentClass}
                  onChange={e => setSelectedPaymentClass(e.target.value as any)}
                  className="px-4 py-2 bg-white border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-primary text-sm font-bold"
                >
                  <option value="All">All Classes</option>
                  {classes.map(c => <option key={c} value={c}>Class {c}th</option>)}
                </select>
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
              <div className="divide-y divide-zinc-100">
                {payments
                  .filter(payment => {
                    if (selectedPaymentClass === 'All') return true;
                    const student = students.find(s => s.uid === payment.userId);
                    return student?.selectedClass === selectedPaymentClass;
                  })
                  .map(payment => {
                    const student = students.find(s => s.uid === payment.userId);
                    const course = courses.find(c => c.id === payment.courseId);
                    return (
                      <div key={payment.id} className="px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                            <IndianRupee size={18} />
                          </div>
                          <div>
                            <p className="font-bold text-zinc-900 text-sm">{student?.displayName || student?.email || 'Unknown Student'}</p>
                            <p className="text-xs text-zinc-500">Purchased: {course?.title || 'Unknown Course'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-zinc-900">₹{payment.amount}</p>
                          <p className="text-[10px] text-emerald-600 font-bold">Success</p>
                        </div>
                      </div>
                    );
                  })}
                {payments.filter(payment => {
                  if (selectedPaymentClass === 'All') return true;
                  const student = students.find(s => s.uid === payment.userId);
                  return student?.selectedClass === selectedPaymentClass;
                }).length === 0 && (
                  <div className="p-12 text-center text-zinc-400 text-sm">No payments found for this class.</div>
                )}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'live' && (
          <div className="space-y-6 pb-24">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-zinc-900">Live Sessions</h2>
                <p className="text-sm text-zinc-500">Manage multiple live classes and their status.</p>
              </div>
              <button 
                onClick={() => {
                  setEditingLive(null);
                  setNewLive({ 
                    title: '', 
                    description: '', 
                    link: '', 
                    classLevel: 'All', 
                    isLive: false,
                    isPublished: true,
                    schedule: { day: '', time: '' }
                  });
                  setShowLiveModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-accent rounded-xl font-bold text-sm"
              >
                <Plus size={18} />
                New Session
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {liveSessions.map(session => (
                <motion.div 
                  layout
                  key={session.id} 
                  className="bg-white p-5 rounded-3xl border border-zinc-200 flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${session.isLive ? 'bg-red-50 text-red-600' : 'bg-zinc-50 text-zinc-400'}`}>
                      <Radio size={24} className={session.isLive ? 'animate-pulse' : ''} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-bold text-zinc-900 truncate">{session.title}</h4>
                        {session.isLive && (
                          <span className="px-1.5 py-0.5 bg-red-600 text-white text-[8px] font-black uppercase rounded">Live</span>
                        )}
                        {session.isPublished === false && (
                          <span className="px-1.5 py-0.5 bg-zinc-200 text-zinc-600 text-[8px] font-black uppercase rounded">Draft</span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 truncate mb-2">{session.link}</p>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-accent text-primary text-[10px] font-bold rounded-full">
                          Class {session.classLevel}
                        </span>
                        {session.schedule && session.schedule.day && (
                          <span className="text-[10px] text-zinc-500 font-bold flex items-center gap-1">
                            <Clock size={10} />
                            {session.schedule.day} • {session.schedule.time}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 justify-end">
                    <button 
                      onClick={() => toggleLiveStatus(session)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${session.isLive ? 'bg-red-50 text-red-600' : 'bg-zinc-100 text-zinc-600'}`}
                    >
                      {session.isLive ? 'Stop' : 'Go Live'}
                    </button>
                    <button 
                      onClick={() => togglePublishStatus(session)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${session.isPublished !== false ? 'bg-emerald-50 text-emerald-600' : 'bg-zinc-100 text-zinc-600'}`}
                    >
                      {session.isPublished !== false ? 'Unpost' : 'Post'}
                    </button>
                    <button 
                      onClick={() => startEditingLive(session)}
                      className="p-2 text-zinc-300 hover:text-primary transition-colors"
                    >
                      <Settings size={20} />
                    </button>
                    <button 
                      onClick={() => deleteLiveSession(session.id)}
                      className="p-2 text-zinc-300 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </motion.div>
              ))}
              {liveSessions.length === 0 && (
                <div className="p-12 text-center text-zinc-400 text-sm bg-white rounded-3xl border border-dashed border-zinc-200">
                  No live sessions created yet. Click "New Session" to start.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-zinc-900">Global Settings</h2>
            <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
              <form onSubmit={handleUpdateSettings} className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">App Logo</label>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center justify-center overflow-hidden">
                        <img src={globalSettings.logoUrl || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-contain p-2" referrerPolicy="no-referrer" />
                      </div>
                      <div className="flex-1 space-y-2">
                        <input 
                          type="text" 
                          value={globalSettings.logoUrl?.startsWith('data:') ? 'Image uploaded' : globalSettings.logoUrl}
                          onChange={e => setGlobalSettings({...globalSettings, logoUrl: e.target.value})}
                          disabled={globalSettings.logoUrl?.startsWith('data:')}
                          className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                          placeholder="Logo Image URL (https://...)"
                        />
                        <div className="flex gap-2">
                          <input 
                            type="file" 
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="hidden"
                            id="logo-upload"
                          />
                          <label 
                            htmlFor="logo-upload"
                            className="flex-1 flex items-center justify-center gap-2 py-2 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-all text-zinc-700 text-xs font-bold"
                          >
                            <Plus size={14} />
                            Upload Logo
                          </label>
                          {globalSettings.logoUrl && (
                            <button 
                              type="button"
                              onClick={() => setGlobalSettings({...globalSettings, logoUrl: ''})}
                              className="px-4 py-2 bg-red-50 text-red-600 rounded-xl font-bold text-xs"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Home Page Notice</label>
                  <textarea 
                    value={globalSettings.homeNotice}
                    onChange={e => setGlobalSettings({...globalSettings, homeNotice: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary h-24"
                    placeholder="Important announcement for students..."
                  />
                </div>
                <button 
                  type="submit"
                  disabled={updatingSettings}
                  className="w-full bg-primary text-accent font-bold py-4 rounded-2xl shadow-lg shadow-accent/20 disabled:opacity-50"
                >
                  {updatingSettings ? 'Updating...' : 'Save Settings'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Admin Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-zinc-200 px-6 py-3 flex justify-around items-center z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'dashboard' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <LayoutDashboard size={24} />
          <span className="text-[10px] font-bold">Stats</span>
        </button>
        <button 
          onClick={() => setActiveTab('courses')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'courses' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <BookOpen size={24} />
          <span className="text-[10px] font-bold">Courses</span>
        </button>
        <button 
          onClick={() => setActiveTab('students')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'students' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <Users size={24} />
          <span className="text-[10px] font-bold">Students</span>
        </button>
        <button 
          onClick={() => setActiveTab('payments')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'payments' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <CreditCard size={24} />
          <span className="text-[10px] font-bold">Payments</span>
        </button>
        <button 
          onClick={() => setActiveTab('live')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'live' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <div className="relative">
            <Radio size={24} />
            {liveSessions.some(s => s.isLive) && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-600 rounded-full animate-pulse" />
            )}
          </div>
          <span className="text-[10px] font-bold">Live</span>
        </button>
        <button 
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'settings' ? 'text-primary' : 'text-zinc-400'}`}
        >
          <Settings size={24} />
          <span className="text-[10px] font-bold">Settings</span>
        </button>
      </nav>

      {/* Add Course Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !adding && setShowAddModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl overflow-y-auto max-h-[90vh] scrollbar-hide"
            >
              <div className="w-12 h-1.5 bg-zinc-200 rounded-full mx-auto mb-8 sm:hidden" />
              
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-zinc-900">{editingCourse ? 'Edit Course' : 'Add Course'}</h3>
                <button onClick={() => {
                  setShowAddModal(false);
                  setEditingCourse(null);
                }} className="p-2 bg-zinc-100 rounded-full text-zinc-400">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddCourse} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Title</label>
                  <input 
                    required
                    type="text" 
                    value={newCourse.title}
                    onChange={e => setNewCourse({...newCourse, title: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-600"
                    placeholder="e.g. Mathematics Masterclass"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Description</label>
                  <textarea 
                    required
                    value={newCourse.description}
                    onChange={e => setNewCourse({...newCourse, description: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-600 h-24"
                    placeholder="Course details..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Price (₹)</label>
                    <input 
                      required
                      type="number" 
                      value={newCourse.price}
                      onChange={e => setNewCourse({...newCourse, price: parseInt(e.target.value) || 0})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Class</label>
                    <select 
                      value={newCourse.classLevel}
                      onChange={e => setNewCourse({...newCourse, classLevel: e.target.value as ClassLevel})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      {classes.map(l => <option key={l} value={l}>Class {l}th</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Duration</label>
                    <input 
                      type="text" 
                      value={newCourse.duration}
                      onChange={e => setNewCourse({...newCourse, duration: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                      placeholder="e.g. 40+ Hours"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Course Validity</label>
                    <input 
                      type="text" 
                      value={newCourse.validity}
                      onChange={e => setNewCourse({...newCourse, validity: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                      placeholder="e.g. 1 Year"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Add Subjects</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={subjectInput}
                      onChange={e => setSubjectInput(e.target.value)}
                      className="flex-1 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Subject name..."
                    />
                    <button 
                      type="button"
                      onClick={addSubject}
                      className="px-4 bg-primary text-accent rounded-2xl font-bold"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {newCourse.subjects.map((sub, i) => (
                      <span key={i} className="px-3 py-1.5 bg-accent text-primary text-xs font-bold rounded-xl flex items-center gap-2">
                        {sub}
                        <button type="button" onClick={() => removeSubject(i)}><X size={14} /></button>
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Intro Video URL (Optional)</label>
                  <input 
                    type="text" 
                    value={newCourse.videoUrl}
                    onChange={e => setNewCourse({...newCourse, videoUrl: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                    placeholder="YouTube or Video Link"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Add Video Lectures</label>
                  <div className="space-y-2">
                    <input 
                      type="text" 
                      value={lectureInput.title}
                      onChange={e => setLectureInput({...lectureInput, title: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                      placeholder="Lecture Title (e.g. Intro to Algebra)"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select 
                        value={lectureInput.subject}
                        onChange={e => setLectureInput({...lectureInput, subject: e.target.value})}
                        className="px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                      >
                        <option value="">Select Subject</option>
                        {newCourse.subjects.map(sub => (
                          <option key={sub} value={sub}>{sub}</option>
                        ))}
                      </select>
                      <input 
                        type="text" 
                        value={lectureInput.videoUrl}
                        onChange={e => setLectureInput({...lectureInput, videoUrl: e.target.value})}
                        className="px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                        placeholder="Video URL"
                      />
                    </div>
                    <button 
                      type="button"
                      onClick={addLecture}
                      className="w-full py-3 bg-primary text-accent rounded-2xl font-bold text-xs"
                    >
                      Add Lecture
                    </button>
                  </div>
                  <div className="space-y-2 mt-3">
                    {newCourse.lectures?.map((lec, i) => (
                      <div key={lec.id} className="p-3 bg-zinc-50 border border-zinc-100 rounded-xl flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 truncate">{lec.title}</p>
                          <div className="flex gap-2">
                            <span className="text-[10px] text-indigo-600 font-bold uppercase">{lec.subject || 'No Subject'}</span>
                            <p className="text-[10px] text-zinc-400 truncate">{lec.videoUrl}</p>
                          </div>
                        </div>
                        <button type="button" onClick={() => removeLecture(i)} className="text-red-500 p-1">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Thumbnail</label>
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={newCourse.thumbnail.startsWith('data:') ? 'Image uploaded' : newCourse.thumbnail}
                        onChange={e => setNewCourse({...newCourse, thumbnail: e.target.value})}
                        disabled={newCourse.thumbnail.startsWith('data:')}
                        className="flex-1 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary text-sm"
                        placeholder="Image URL (https://...)"
                      />
                      {newCourse.thumbnail.startsWith('data:') && (
                        <button 
                          type="button"
                          onClick={() => setNewCourse({...newCourse, thumbnail: ''})}
                          className="px-4 bg-red-50 text-red-600 rounded-2xl font-bold text-xs"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    
                    <div className="relative">
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="thumbnail-upload"
                      />
                      <label 
                        htmlFor="thumbnail-upload"
                        className="flex items-center justify-center gap-2 w-full py-3 border-2 border-dashed border-zinc-200 rounded-2xl cursor-pointer hover:border-primary hover:bg-zinc-50 transition-all text-zinc-500 text-sm font-medium"
                      >
                        <Plus size={18} />
                        Upload from device
                      </label>
                    </div>

                    {newCourse.thumbnail && (
                      <div className="mt-2 rounded-2xl overflow-hidden border border-zinc-100 aspect-video">
                        <img 
                          src={newCourse.thumbnail} 
                          alt="Preview" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <button 
                  type="submit"
                  disabled={adding}
                  className="w-full bg-primary text-accent font-bold py-4 rounded-2xl shadow-lg shadow-accent/20 mt-4 disabled:opacity-50"
                >
                  {adding ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Live Session Modal */}
      <AnimatePresence>
        {showLiveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLiveModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl overflow-y-auto max-h-[90vh] scrollbar-hide"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-zinc-900">{editingLive ? 'Edit Session' : 'New Session'}</h3>
                <button onClick={() => setShowLiveModal(false)} className="p-2 bg-zinc-100 rounded-full text-zinc-400">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddLive} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Session Title</label>
                  <input 
                    required
                    type="text" 
                    value={newLive.title}
                    onChange={e => setNewLive({...newLive, title: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                    placeholder="e.g. Physics Doubt Class"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Live Link</label>
                  <input 
                    required
                    type="text" 
                    value={newLive.link}
                    onChange={e => setNewLive({...newLive, link: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Zoom, Meet, or YouTube Link"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Session Description</label>
                  <textarea 
                    value={newLive.description}
                    onChange={e => setNewLive({...newLive, description: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary h-20 text-sm"
                    placeholder="What will be covered in this session?"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Target Class</label>
                  <select 
                    value={newLive.classLevel}
                    onChange={e => setNewLive({...newLive, classLevel: e.target.value as any})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="All">All Classes</option>
                    {classes.map(c => <option key={c} value={c}>Class {c}th</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Schedule Day</label>
                    <input 
                      type="text" 
                      value={newLive.schedule.day}
                      onChange={e => setNewLive({...newLive, schedule: { ...newLive.schedule, day: e.target.value }})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                      placeholder="e.g. MON, TUE"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Schedule Time</label>
                    <input 
                      type="text" 
                      value={newLive.schedule.time}
                      onChange={e => setNewLive({...newLive, schedule: { ...newLive.schedule, time: e.target.value }})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary"
                      placeholder="e.g. 06:00 PM"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
                  <div>
                    <p className="text-sm font-bold text-zinc-900">Post Session</p>
                    <p className="text-[10px] text-zinc-500">Visible to students</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setNewLive({...newLive, isPublished: !newLive.isPublished})}
                    className={`w-10 h-5 rounded-full transition-colors relative ${newLive.isPublished ? 'bg-emerald-500' : 'bg-zinc-300'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${newLive.isPublished ? 'left-5.5' : 'left-0.5'}`} />
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Description (Optional)</label>
                  <textarea 
                    value={newLive.description}
                    onChange={e => setNewLive({...newLive, description: e.target.value})}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:ring-2 focus:ring-primary h-24"
                    placeholder="What will be covered?"
                  />
                </div>
                
                <button 
                  type="submit"
                  disabled={addingLive}
                  className="w-full py-4 bg-primary text-accent rounded-2xl font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  {addingLive ? <Loader2 className="animate-spin" /> : (editingLive ? 'Update Session' : 'Create Session')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmAction && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmAction(null)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-[32px] p-8 shadow-2xl"
            >
              <h3 className="text-xl font-bold text-zinc-900 mb-2">{confirmAction.title}</h3>
              <p className="text-zinc-500 text-sm mb-6">{confirmAction.message}</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setConfirmAction(null)}
                  className="flex-1 py-3 bg-zinc-100 text-zinc-600 font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmAction.onConfirm}
                  className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
