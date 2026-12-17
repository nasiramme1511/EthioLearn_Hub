import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

interface Option {
  id: string;
  name?: string;
  title?: string;
  code?: string;
  year?: number;
  label?: string;
}

interface Props {
  universities: Option[];
  departments: Option[];
  courses: Option[];
  years: Option[];
  colleges?: Option[];
  programs?: Option[];
  defaults?: Record<string, string | undefined>;
  compact?: boolean;
}

export function ExamSearchForm({
  universities,
  departments,
  courses,
  years,
  colleges = [],
  programs = [],
  defaults = {},
  compact = false,
}: Props) {
  return (
    <form action="/exams" method="get" className={compact ? "grid gap-3" : "grid gap-3 md:grid-cols-3 lg:grid-cols-4"}>
      <label className="md:col-span-2">
        <Label htmlFor="search">Search exams</Label>
        <div className="relative mt-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-ink-500" aria-hidden="true" />
          <Input id="search" name="search" defaultValue={defaults.search} placeholder="Course, department or university" className="pl-9" />
        </div>
      </label>
      <label>
        <Label htmlFor="category">Exam type</Label>
        <Select id="category" name="category" defaultValue={defaults.category} className="mt-1">
          <option value="">All types</option>
          <option value="EXIT">Exit exams</option>
          <option value="FRESHMAN">Freshman courses</option>
          <option value="ENTRANCE">Entrance exams</option>
        </Select>
      </label>
      <label>
        <Label htmlFor="availability">Availability</Label>
        <Select id="availability" name="availability" defaultValue={defaults.availability} className="mt-1">
          <option value="">Any time</option>
          <option value="available">Open now</option>
          <option value="upcoming">Upcoming</option>
          <option value="closed">Closed</option>
        </Select>
      </label>
      <label>
        <Label htmlFor="universityId">University</Label>
        <Select id="universityId" name="universityId" defaultValue={defaults.universityId} className="mt-1">
          <option value="">All universities</option>
          {universities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </label>
      {colleges.length > 0 ? (
        <label>
          <Label htmlFor="collegeId">College</Label>
          <Select id="collegeId" name="collegeId" defaultValue={defaults.collegeId} className="mt-1">
            <option value="">All colleges</option>
            {colleges.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </label>
      ) : null}
      <label>
        <Label htmlFor="departmentId">Department</Label>
        <Select id="departmentId" name="departmentId" defaultValue={defaults.departmentId} className="mt-1">
          <option value="">All departments</option>
          {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </label>
      {programs.length > 0 ? (
        <label>
          <Label htmlFor="programId">Program</Label>
          <Select id="programId" name="programId" defaultValue={defaults.programId} className="mt-1">
            <option value="">All programs</option>
            {programs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </label>
      ) : null}
      <label>
        <Label htmlFor="courseId">Course</Label>
        <Select id="courseId" name="courseId" defaultValue={defaults.courseId} className="mt-1">
          <option value="">All courses</option>
          {courses.map((item) => <option key={item.id} value={item.id}>{item.code} — {item.title}</option>)}
        </Select>
      </label>
      <label>
        <Label htmlFor="year">Year</Label>
        <Select id="year" name="year" defaultValue={defaults.year} className="mt-1">
          <option value="">All years</option>
          {years.map((item) => <option key={item.id} value={item.year}>{item.label}</option>)}
        </Select>
      </label>
      <label>
        <Label htmlFor="accessPolicy">Access</Label>
        <Select id="accessPolicy" name="accessPolicy" defaultValue={defaults.accessPolicy} className="mt-1">
          <option value="">Any access</option>
          <option value="PUBLIC">Public</option>
          <option value="ENROLLED">Enrolled students</option>
          <option value="SUBSCRIPTION">Premium</option>
          <option value="INVITE_ONLY">Invitation only</option>
        </Select>
      </label>
      <div className="flex items-end gap-2 md:col-span-2 lg:col-span-4">
        <Button type="submit" className="w-full sm:w-auto">Explore exams</Button>
        <Button type="reset" variant="secondary" className="w-full sm:w-auto">Reset</Button>
      </div>
    </form>
  );
}
