/**
 * Shapes shared by the results pages (student, teacher, admin). Plain data
 * only: numbers are already converted from the database's numeric strings.
 */

export interface Cell {
  markStatus: string;
  marks: number | null;
  fullMarks: number;
  gradeLabel: string | null;
  gradePoint: number | null;
  isPass: boolean | null;
}

export interface RemarkRow {
  classTeacherRemark: string | null;
  adminRemark: string | null;
  conductGrade: string | null;
}

export interface AttendanceRow {
  present: number;
  absent: number;
  late: number;
  leave: number;
  /** Days counted toward the percentage (present + late + absent). */
  counted: number;
  percent: number | null;
}

export interface StudentResult {
  resultId: string;
  enrollmentId: string;
  studentId: string;
  fullName: string;
  studentCode: string;
  photoFileId: string | null;
  gender: string;
  dateOfBirth: string;
  fatherName: string | null;
  motherName: string | null;
  rollNo: number | null;
  sectionId: string;
  sectionName: string;
  totalMarks: number;
  totalFullMarks: number;
  percentage: number;
  gpa: number | null;
  gradeLabel: string | null;
  resultStatus: string;
  failedSubjectCount: number;
  classPosition: number | null;
  sectionPosition: number | null;
  isPublished: boolean;
  /** Keyed by exam subject id. */
  cells: Record<string, Cell>;
  remarks: RemarkRow | null;
  attendance: AttendanceRow | null;
}

export interface ResultSubject {
  id: string;
  subjectId: string;
  name: string;
  code: string;
  fullMarks: number;
  passMarks: number;
  isOptional: boolean;
  countsInTotal: boolean;
  examDate: string | null;
}

export interface ResultBand {
  gradeLabel: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number | null;
  remark: string | null;
  isFail: boolean;
}

export interface ResultSection {
  id: string;
  name: string;
  classTeacherId: string | null;
  classTeacherName: string | null;
}

export interface SchoolInfo {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  eiin: string | null;
  motto: string | null;
}

export interface ResultSet {
  examClassId: string;
  status: string;
  publishedAt: Date | null;
  overallPassPercent: number | null;
  exam: { id: string; name: string; examType: string; startDate: string | null; endDate: string | null };
  session: { id: string; name: string };
  classInfo: { id: string; name: string };
  scaleName: string;
  school: SchoolInfo;
  bands: ResultBand[];
  subjects: ResultSubject[];
  sections: ResultSection[];
  students: StudentResult[];
}

export interface SubjectStat {
  appeared: number;
  absent: number;
  exempt: number;
  passed: number;
  failed: number;
  highest: number | null;
  highestNames: string[];
  lowest: number | null;
  average: number | null;
  passRate: number | null;
}

export interface Summary {
  total: number;
  passed: number;
  failed: number;
  incomplete: number;
  passRate: number | null;
  avgPercent: number | null;
  highestPercent: number | null;
  lowestPercent: number | null;
  avgGpa: number | null;
  topperName: string | null;
}

export interface DistributionRow {
  label: string;
  count: number;
  share: number;
  isFail: boolean;
}
