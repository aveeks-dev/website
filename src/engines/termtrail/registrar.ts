// Parses the Registrar's "All classes" schedule CSV into per-course
// section data. Pure functions only: scripts/import-schedule.ts handles
// file I/O. Imports must stay relative (no "@/") so plain Node can run this.

export type Day = "M" | "T" | "W" | "Th" | "F" | "S" | "Su";

export type ScheduleMeeting = {
  days: Day[];
  start: string; // "HH:MM", 24-hour
  end: string;
  location: string;
};

export type ScheduleSection = {
  classNumber: string; // unique per term; what students enter to register
  number: string; // "001", "011", ...
  component: string; // "LEC", "DIS", "LAB", "SEM", ...
  instructors: string[];
  meetings: ScheduleMeeting[]; // empty when the time is "ARR" (arranged)
};

export type ScheduleCourse = {
  id: string; // "eecs-281", matching Course.id in data/courses.json
  code: string; // "EECS 281"
  title: string;
  department: string;
  school: string; // Registrar's academic group: "Engineering", "LSA", ...
  credits: string; // "4", "1-3"
  sections: ScheduleSection[];
};

