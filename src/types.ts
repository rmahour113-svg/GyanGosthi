export type ClassLevel = '6' | '7' | '8' | '9' | '10' | '11' | '12';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  selectedClass?: ClassLevel;
  role: 'student' | 'admin';
  purchasedCourses: string[];
  status?: 'active' | 'banned';
  createdAt?: string;
}

export interface Lecture {
  id: string;
  title: string;
  videoUrl: string;
  subject?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  classLevel: ClassLevel;
  thumbnail?: string;
  duration?: string;
  validity?: string;
  subjects?: string[];
  videoUrl?: string;
  lectures?: Lecture[];
  averageRating?: number;
  ratingCount?: number;
}

export interface Rating {
  id: string;
  userId: string;
  courseId: string;
  rating: number;
  comment?: string;
  timestamp: any;
  userName?: string;
}

export interface Purchase {
  id: string;
  userId: string;
  courseId: string;
  timestamp: any;
  amount: number;
}

export interface GlobalSettings {
  homeNotice: string;
  logoUrl?: string;
}

export interface LiveSession {
  id: string;
  title: string;
  description?: string;
  link: string;
  isLive: boolean;
  isPublished: boolean;
  schedule?: {
    day: string;
    time: string;
  };
  classLevel?: ClassLevel | 'All';
  createdAt: string;
}
