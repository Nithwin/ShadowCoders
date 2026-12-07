/** Editable profile fields shared by the profile form components. */
export type ProfileFormData = {
  name: string;
  reg_no: string;
  year: string;
  department: string;
  section: string;
  pictureUrl: string;
  leetcodeId: string;
  githubUrl: string;
};

/** Password fields collected alongside profile edits. */
export type PasswordFormData = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** Aggregated academic stats shown as cards on the profile page. */
export type ProfileStats = {
  totalExams: number;
  averageScore: number;
  currentStreak: number;
  longestStreak: number;
  totalScore: number;
  totalMaxScore: number;
};
