import { useEffect, useState } from 'react';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, ClassLevel, GlobalSettings } from '../types';
import { motion } from 'motion/react';
import { GraduationCap, ChevronRight } from 'lucide-react';

interface Props {
  profile: UserProfile;
  onClassSelected: (profile: UserProfile) => void;
}

const DEFAULT_LOGO = "https://cdn-icons-png.flaticon.com/512/3413/3413535.png";

export default function ClassSelection({ profile, onClassSelected }: Props) {
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const classes: ClassLevel[] = ['6', '7', '8', '9', '10', '11', '12'];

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

  const handleSelect = async (classLevel: ClassLevel) => {
    const docRef = doc(db, 'users', profile.uid);
    await updateDoc(docRef, { selectedClass: classLevel });
    onClassSelected({ ...profile, selectedClass: classLevel });
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 md:p-6">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8 md:mb-12">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-indigo-600 text-white mb-4 md:mb-6 shadow-xl shadow-indigo-200 overflow-hidden"
          >
            <img src={globalSettings?.logoUrl || DEFAULT_LOGO} alt="Logo" className="w-full h-full object-contain p-2" referrerPolicy="no-referrer" />
          </motion.div>
          <h1 className="text-2xl md:text-4xl font-bold text-zinc-900 tracking-tight mb-2 md:mb-4 px-4">Welcome to Gyan Gosthi</h1>
          <p className="text-base md:text-xl text-zinc-500 max-w-lg mx-auto px-6">
            Select your class to see the best courses tailored for your academic success.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 md:gap-4 px-2">
          {classes.map((c, idx) => (
            <motion.button
              key={c}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => handleSelect(c)}
              className="group relative bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl border border-zinc-200 hover:border-indigo-600 hover:shadow-2xl hover:shadow-indigo-100 transition-all text-center flex flex-col items-center justify-center gap-3 md:gap-4 shadow-sm"
            >
              <span className="text-2xl md:text-3xl font-bold text-zinc-900 group-hover:text-indigo-600 transition-colors">{c}th</span>
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-zinc-50 group-hover:bg-indigo-50 flex items-center justify-center transition-colors">
                <ChevronRight size={16} className="text-zinc-400 group-hover:text-indigo-600 transition-colors md:w-5 md:h-5" />
              </div>
            </motion.button>
          ))}
        </div>

        <p className="text-center text-zinc-400 mt-8 md:mt-12 text-xs md:text-sm font-medium px-6">
          You can change your class later from your profile settings.
        </p>
      </div>
    </div>
  );
}
