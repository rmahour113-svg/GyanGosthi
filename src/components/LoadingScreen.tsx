import React from 'react';
import { motion } from 'motion/react';
import { GraduationCap, Loader2 } from 'lucide-react';

interface Props {
  logoUrl?: string;
}

const DEFAULT_LOGO = "https://cdn-icons-png.flaticon.com/512/3413/3413535.png";

export default function LoadingScreen({ logoUrl }: Props) {
  const displayLogo = logoUrl || DEFAULT_LOGO;
  
  return (
    <div className="h-screen w-full flex flex-col items-center justify-center bg-white">
      <motion.div 
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ 
          duration: 0.5,
          repeat: Infinity,
          repeatType: "reverse"
        }}
        className="w-20 h-20 rounded-3xl bg-indigo-600 flex items-center justify-center text-white shadow-2xl shadow-indigo-200 mb-8 overflow-hidden"
      >
        <img src={displayLogo} alt="Logo" className="w-full h-full object-contain p-2" referrerPolicy="no-referrer" />
      </motion.div>
      
      <div className="flex flex-col items-center gap-2">
        <h2 className="text-xl font-bold text-zinc-900 tracking-tight">Loading App</h2>
        <div className="flex items-center gap-2 text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-xs font-medium uppercase tracking-widest text-zinc-400">Please wait</span>
        </div>
      </div>

      <motion.div 
        initial={{ width: 0 }}
        animate={{ width: "120px" }}
        transition={{ duration: 1.5, repeat: Infinity }}
        className="h-1 bg-indigo-600 rounded-full mt-8 opacity-20"
      />
    </div>
  );
}
