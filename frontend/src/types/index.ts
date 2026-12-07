/**
 * Enums must match the Prisma schema *exactly*
 */
/** User roles, matching the backend Prisma enum. */
export enum Role {
  STUDENT = 'STUDENT',
  STAFF = 'STAFF',
  ADMIN = 'ADMIN',
}

/** Question types supported by the exam engine. */
export enum QType {
  MCQ = 'MCQ',
  CODING = 'CODING',
  ESSAY = 'ESSAY',
  SPEAKING = 'SPEAKING',
  LISTENING = 'LISTENING',
  FILL = 'FILL',
  READING = 'READING',
  SQL = 'SQL',
}

/**
 * LeetCode profile and contest statistics shown on user profiles.
 */
export interface LeetCodeStats {
  total: number;
  easy: number;
  medium: number;
  hard: number;
  contest?: {
    attended: number;
    rating: number;
    globalRanking: number;
    topPercentage: number;
    weeklyAttended?: number;
    biweeklyAttended?: number;
    weeklyContests?: Array<{
      title: string;
      date: string;
      rating: number;
      ranking: number;
      problemsSolved: number;
      totalProblems: number;
      finishTimeInSeconds: number;
      q1: number;
      q2: number;
      q3: number;
      q4: number;
    }>;
    biweeklyContests?: Array<{
      title: string;
      date: string;
      rating: number;
      ranking: number;
      problemsSolved: number;
      totalProblems: number;
      finishTimeInSeconds: number;
      q1: number;
      q2: number;
      q3: number;
      q4: number;
    }>;
    latestWeekly?: any;
    latestBiweekly?: any;
  } | null;
  lastUpdated: string;
}

/**
 * The user object returned from /api/me
 * Note: We make 'password' optional and exclude it.
 * The backend should *never* send the password hash to the frontend.
 */
/** Authenticated user returned by `/auth/me`. Never includes the password hash. */
export interface User {
  id: string;
  reg_no: string | null;
  email: string;
  name: string | null;
  role: Role;
  year: number | null;
  department: string | null;
  section: string | null;
  pictureUrl: string | null;
  leetcodeId: string | null;
  githubUrl?: string | null;
  leetcodeStats: LeetCodeStats | null;
  points: number;
  createdAt: string;
  updatedAt: string;
}

/** Values exposed by the authentication context. */
export interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;

  logout: () => void;
  updateUser: (updateData: Partial<User>) => Promise<void>;
}

/** Lifecycle states of an exam. */
export enum ExamStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CLOSED = 'CLOSED',
}

/** How exam timers are configured across the whole exam and its sections. */
export enum TimingMode {
  OVERALL_ONLY = 'OVERALL_ONLY',
  PER_SECTION_ONLY = 'PER_SECTION_ONLY',
  BOTH = 'BOTH',
}

/** Rules controlling whether students can move between sections. */
export enum SectionLockPolicy {
  NONE = 'NONE',
  LOCK_ON_COMPLETE = 'LOCK_ON_COMPLETE',
  LINEAR_NO_BACKTRACK = 'LINEAR_NO_BACKTRACK',
}

/** Full exam shape used by admin edit pages and listings. */
export interface Exam {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  timingMode: TimingMode;
  durationMins: number;
  sectionLockPolicy: SectionLockPolicy;
  randomizeQuestions: boolean;
  negativeMarkPerWrong: number | null;
  status: ExamStatus;
  maxAttempts?: number | null;
  maxTabSwitches?: number | null;
  allowedLanguages?: string[] | null;
  enableProctoring?: boolean;
  releaseResults?: boolean;
  mode?: 'STANDARD' | 'DYNAMIC';
  dynamicQuestionCount?: number | null;
  dynamicTopics?: string[] | null;
  createdAt: string;
  updatedAt: string;
  assignments?: any[]; // We can refine this type if needed, but array existence check is enough for now
}
