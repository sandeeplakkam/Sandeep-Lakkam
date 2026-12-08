import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  createClassroomAnnouncement,
  createClassroomCourse,
  createClassroomCourseWork,
  createClassroomMaterial,
  createClassroomTopic,
  deleteClassroomAnnouncement,
  deleteClassroomCourse,
  listClassroomAnnouncements,
  listClassroomCourses,
  listClassroomCourseWork,
  listClassroomMaterials,
  listClassroomRoster,
  listClassroomSubmissions,
  listClassroomTopics,
  updateClassroomCourseState,
  type GoogleClassroomAnnouncement,
  type GoogleClassroomCourse,
  type GoogleClassroomCourseWork,
  type GoogleClassroomMaterial,
  type GoogleClassroomRosterMember,
  type GoogleClassroomSubmission,
  type GoogleClassroomTopic,
} from '../lib/googleWorkspace.ts';
import type { UserRole, WorkspaceBootstrap } from '../types/kaamnear.ts';
import type { DocsTasksConfirmationRequest } from './WorkspaceDocsTasksPanels.tsx';

interface WorkspaceClassroomPanelProps {
  accessToken: string;
  workspace: WorkspaceBootstrap;
  role: UserRole;
  onRequestConfirm: (req: DocsTasksConfirmationRequest) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onWorkspaceError: (err: unknown, fallback: string) => void;
}

type CourseInnerTab = 'stream' | 'coursework' | 'materials' | 'topics' | 'roster';

interface CourseTemplate {
  id: string;
  label: string;
  name: string;
  section: string;
  room: string;
  description: string;
}

const DAILY_JOBS_COURSE_TEMPLATES: CourseTemplate[] = [
  {
    id: 'delivery_geofence',
    label: 'Delivery & 150 m Geofence SOP',
    name: 'DailyJobs Delivery & Silent Hub SOP',
    section: 'Tier 2 · Hyperlocal Mobility & Dark-Store',
    room: 'Pan-India Digital Chowk',
    description:
      'Hands-on training for 5–10 km hyperlocal delivery, Silent Delivery (PwD) visual-alert checklists, 150 m / 50 m geofence check-in, and instant UPI escrow release.',
  },
  {
    id: 'home_healthcare',
    label: 'Home Nurse, GDA & Rx Safety',
    name: 'DailyJobs Home Nursing & GDA Certification',
    section: 'Tier 3 · INC Nursing, Elder Care & ICU',
    room: 'Clinical Care Track (S-01–S-05)',
    description:
      'Regulated home care protocol covering doctor prescription checks, IM/SC/IV sharps disposal, BiPAP/O2 monitoring, patient dignity, and IT Rules 2021 privacy guardrails.',
  },
  {
    id: 'retail_promoter',
    label: 'Kirana, Events & UPI Escrow',
    name: 'DailyJobs Retail, Event Promoter & e-Shram Batch',
    section: 'Tier 1–2 · Retail, BTL & Rural Crews',
    room: 'Onboarding Batch',
    description:
      'Practical store-floor billing, festival promoter SOPs, e-Shram ₹2L PMSBY registration, and PM SVANidhi digital credit trail setup.',
  },
];

function formatTimestamp(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const WorkspaceClassroomPanel: React.FC<WorkspaceClassroomPanelProps> = ({
  accessToken,
  workspace,
  role,
  onRequestConfirm,
  onNotify,
  onWorkspaceError,
}) => {
  const [courses, setCourses] = useState<GoogleClassroomCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [innerTab, setInnerTab] = useState<CourseInnerTab>('stream');

  // Create course form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseSection, setCourseSection] = useState('');
  const [courseRoom, setCourseRoom] = useState('');
  const [courseDescription, setCourseDescription] = useState('');

  // Selected course detail data
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [announcements, setAnnouncements] = useState<GoogleClassroomAnnouncement[]>([]);
  const [courseWork, setCourseWork] = useState<GoogleClassroomCourseWork[]>([]);
  const [materials, setMaterials] = useState<GoogleClassroomMaterial[]>([]);
  const [topics, setTopics] = useState<GoogleClassroomTopic[]>([]);
  const [teachers, setTeachers] = useState<GoogleClassroomRosterMember[]>([]);
  const [students, setStudents] = useState<GoogleClassroomRosterMember[]>([]);

  // Submissions viewer per assignment
  const [expandedWorkId, setExpandedWorkId] = useState<string | null>(null);
  const [submissionsByWork, setSubmissionsByWork] = useState<
    Record<string, GoogleClassroomSubmission[]>
  >({});
  const [loadingSubmissionsId, setLoadingSubmissionsId] = useState<string | null>(null);

  // Inline create inputs
  const [announcementText, setAnnouncementText] = useState('');
  const [workTitle, setWorkTitle] = useState('');
  const [workDesc, setWorkDesc] = useState('');
  const [workPoints, setWorkPoints] = useState('100');
  const [materialTitle, setMaterialTitle] = useState('');
  const [materialDesc, setMaterialDesc] = useState('');
  const [topicName, setTopicName] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? null;

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    try {
      const list = await listClassroomCourses(accessToken, 40);
      setCourses(list);
      setSelectedCourseId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      onWorkspaceError(err, 'Could not load Google Classroom courses.');
    } finally {
      setLoadingCourses(false);
    }
  }, [accessToken, onWorkspaceError]);

  const loadCourseDetails = useCallback(
    async (courseId: string) => {
      setLoadingDetail(true);
      setExpandedWorkId(null);
      try {
        const [annRes, workRes, matRes, topRes, rosterRes] = await Promise.allSettled([
          listClassroomAnnouncements(accessToken, courseId),
          listClassroomCourseWork(accessToken, courseId),
          listClassroomMaterials(accessToken, courseId),
          listClassroomTopics(accessToken, courseId),
          listClassroomRoster(accessToken, courseId),
        ]);
        setAnnouncements(annRes.status === 'fulfilled' ? annRes.value : []);
        setCourseWork(workRes.status === 'fulfilled' ? workRes.value : []);
        setMaterials(matRes.status === 'fulfilled' ? matRes.value : []);
        setTopics(topRes.status === 'fulfilled' ? topRes.value : []);
        if (rosterRes.status === 'fulfilled') {
          setTeachers(rosterRes.value.teachers);
          setStudents(rosterRes.value.students);
        } else {
          setTeachers([]);
          setStudents([]);
        }
      } catch (err) {
        onWorkspaceError(err, 'Could not load course stream and classwork.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [accessToken, onWorkspaceError]
  );

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    if (selectedCourseId) {
      void loadCourseDetails(selectedCourseId);
    }
  }, [selectedCourseId, loadCourseDetails]);

  const applyTemplate = (tpl: CourseTemplate) => {
    setCourseName(tpl.name);
    setCourseSection(tpl.section);
    setCourseRoom(tpl.room);
    setCourseDescription(tpl.description);
    setShowCreateForm(true);
  };

  const handleCreateCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) {
      onNotify('error', 'Please enter a course name before creating.');
      return;
    }
    const cleanName = courseName.trim();
    const cleanSection = courseSection.trim();
    const cleanRoom = courseRoom.trim();
    const cleanDesc = courseDescription.trim();

    onRequestConfirm({
      title: `Create Google Classroom course "${cleanName}"?`,
      description:
        'This will create a new class owned by your signed-in Google account in Google Classroom.',
      details: [
        { label: 'Course Name', value: cleanName },
        { label: 'Section / Track', value: cleanSection || 'General Training' },
        { label: 'Owner Account', value: workspace.user.email },
      ],
      confirmLabel: 'Create Course',
      tone: 'primary',
      execute: async () => {
        const created = await createClassroomCourse(accessToken, {
          name: cleanName,
          section: cleanSection,
          room: cleanRoom,
          description: cleanDesc,
          descriptionHeading: cleanName,
        });
        setCourses((prev) => [created, ...prev]);
        setSelectedCourseId(created.id);
        setCourseName('');
        setCourseSection('');
        setCourseRoom('');
        setCourseDescription('');
        setShowCreateForm(false);
        onNotify('success', `Created Google Classroom course "${created.name}".`);
      },
    });
  };

  const handleToggleCourseState = (course: GoogleClassroomCourse, nextState: 'ACTIVE' | 'ARCHIVED') => {
    onRequestConfirm({
      title: `${nextState === 'ACTIVE' ? 'Activate' : 'Archive'} "${course.name}"?`,
      description:
        nextState === 'ACTIVE'
          ? 'This will make the course ACTIVE in Google Classroom so trainees can join using its enrollment code.'
          : 'This will move the course to ARCHIVED status in Google Classroom. Existing posts remain read-only.',
      details: [
        { label: 'Course', value: course.name },
        { label: 'Current State', value: course.courseState },
        { label: 'New State', value: nextState },
      ],
      confirmLabel: nextState === 'ACTIVE' ? 'Activate Course' : 'Archive Course',
      tone: 'primary',
      execute: async () => {
        const updated = await updateClassroomCourseState(accessToken, course.id, nextState);
        setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        onNotify('success', `Updated "${updated.name}" status to ${updated.courseState}.`);
      },
    });
  };

  const handleDeleteCourse = (course: GoogleClassroomCourse) => {
    onRequestConfirm({
      title: `Permanently delete "${course.name}" from Google Classroom?`,
      description:
        'This permanently deletes the class and cannot be undone. Google Classroom only allows deleting ARCHIVED or PROVISIONED courses.',
      details: [
        { label: 'Course Name', value: course.name },
        { label: 'Course ID', value: course.id },
        { label: 'Current State', value: course.courseState },
      ],
      confirmLabel: 'Delete Course Permanently',
      tone: 'danger',
      execute: async () => {
        await deleteClassroomCourse(accessToken, course.id);
        setCourses((prev) => {
          const remaining = prev.filter((c) => c.id !== course.id);
          setSelectedCourseId(remaining[0]?.id ?? null);
          return remaining;
        });
        onNotify('success', `Deleted Google Classroom course "${course.name}".`);
      },
    });
  };

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !announcementText.trim()) return;
    const text = announcementText.trim();
    onRequestConfirm({
      title: `Post announcement to "${selectedCourse.name}"?`,
      description: 'This will publish a live stream announcement visible to all enrolled teachers and students.',
      details: [
        { label: 'Course', value: selectedCourse.name },
        { label: 'Message Preview', value: text.length > 140 ? `${text.slice(0, 140)}…` : text },
      ],
      confirmLabel: 'Publish Announcement',
      tone: 'primary',
      execute: async () => {
        const created = await createClassroomAnnouncement(accessToken, selectedCourse.id, text);
        setAnnouncements((prev) => [created, ...prev]);
        setAnnouncementText('');
        onNotify('success', `Published announcement to "${selectedCourse.name}".`);
      },
    });
  };

  const handleDeleteAnnouncement = (ann: GoogleClassroomAnnouncement) => {
    if (!selectedCourse) return;
    onRequestConfirm({
      title: 'Delete announcement from Google Classroom?',
      description: 'This permanently removes the stream announcement from the course.',
      details: [
        { label: 'Course', value: selectedCourse.name },
        { label: 'Content', value: ann.text.length > 120 ? `${ann.text.slice(0, 120)}…` : ann.text },
      ],
      confirmLabel: 'Delete Announcement',
      tone: 'danger',
      execute: async () => {
        await deleteClassroomAnnouncement(accessToken, selectedCourse.id, ann.id);
        setAnnouncements((prev) => prev.filter((item) => item.id !== ann.id));
        onNotify('success', 'Deleted announcement from Google Classroom.');
      },
    });
  };

  const handleCreateCourseWork = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !workTitle.trim()) return;
    const title = workTitle.trim();
    const description = workDesc.trim();
    const parsedPoints = workPoints.trim() ? Number(workPoints) : undefined;

    onRequestConfirm({
      title: `Publish assignment "${title}"?`,
      description:
        'This will create a live CourseWork assignment in Google Classroom for enrolled trainees.',
      details: [
        { label: 'Course', value: selectedCourse.name },
        { label: 'Assignment Title', value: title },
        {
          label: 'Max Points',
          value:
            typeof parsedPoints === 'number' && Number.isFinite(parsedPoints)
              ? `${parsedPoints} pts`
              : 'Ungraded',
        },
      ],
      confirmLabel: 'Publish Assignment',
      tone: 'primary',
      execute: async () => {
        const created = await createClassroomCourseWork(accessToken, selectedCourse.id, {
          title,
          description,
          maxPoints: parsedPoints,
        });
        setCourseWork((prev) => [created, ...prev]);
        setWorkTitle('');
        setWorkDesc('');
        onNotify('success', `Published assignment "${created.title}".`);
      },
    });
  };

  const handleCreateMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !materialTitle.trim()) return;
    const title = materialTitle.trim();
    const description = materialDesc.trim();
    onRequestConfirm({
      title: `Publish training material "${title}"?`,
      description:
        'This will post a non-graded reference material (SOP, manual, or checklist) into Google Classroom.',
      details: [
        { label: 'Course', value: selectedCourse.name },
        { label: 'Material Title', value: title },
      ],
      confirmLabel: 'Publish Material',
      tone: 'primary',
      execute: async () => {
        const created = await createClassroomMaterial(accessToken, selectedCourse.id, {
          title,
          description,
        });
        setMaterials((prev) => [created, ...prev]);
        setMaterialTitle('');
        setMaterialDesc('');
        onNotify('success', `Published training material "${created.title}".`);
      },
    });
  };

  const handleCreateTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !topicName.trim()) return;
    const name = topicName.trim();
    onRequestConfirm({
      title: `Create topic "${name}"?`,
      description: 'This adds a new module topic inside your Google Classroom course.',
      details: [
        { label: 'Course', value: selectedCourse.name },
        { label: 'Topic Name', value: name },
      ],
      confirmLabel: 'Create Topic',
      tone: 'primary',
      execute: async () => {
        const created = await createClassroomTopic(accessToken, selectedCourse.id, name);
        setTopics((prev) => [created, ...prev]);
        setTopicName('');
        onNotify('success', `Created topic "${created.name}".`);
      },
    });
  };

  const handleInspectSubmissions = async (work: GoogleClassroomCourseWork) => {
    if (!selectedCourse) return;
    if (expandedWorkId === work.id) {
      setExpandedWorkId(null);
      return;
    }
    setExpandedWorkId(work.id);
    setLoadingSubmissionsId(work.id);
    try {
      const subs = await listClassroomSubmissions(accessToken, selectedCourse.id, work.id);
      setSubmissionsByWork((prev) => ({ ...prev, [work.id]: subs }));
    } catch (err) {
      onWorkspaceError(err, 'Could not load student submissions for this assignment.');
    } finally {
      setLoadingSubmissionsId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 2000);
  };

  const filteredCourses = courses.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.section.toLowerCase().includes(q) ||
      c.enrollmentCode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Top Action & Quick Template Strip */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
              <GraduationCap className="w-4 h-4 text-emerald-700" />
              <span>Google Classroom · Workforce Training &amp; Skill Certification</span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              {role === 'employer'
                ? 'Run Shift Training Batches, Publish SOPs & Track Trainee Submissions'
                : 'View Your Enrolled Skill Courses, Safety SOPs & Daily Training Assignments'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Live sync with <span className="font-mono">classroom.googleapis.com/v1</span>. Every create, update, or
              delete action requires your explicit confirmation before touching Google Classroom.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadCourses()}
              disabled={loadingCourses}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingCourses ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showCreateForm ? 'Close Form' : 'New Training Course'}</span>
            </button>
          </div>
        </div>

        {/* 1-Click Daily Jobs Course Templates */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-emerald-200/70">
          <span className="text-[11px] font-bold text-emerald-900">Quick DailyJobs Templates:</span>
          {DAILY_JOBS_COURSE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="px-2.5 py-1 text-[11px] font-bold text-emerald-900 bg-white hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer transition-colors"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        {/* Create New Course Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateCourseSubmit}
            className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3 shadow-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Course Name *
                </label>
                <input
                  type="text"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="e.g. DailyJobs Delivery & 150 m Geofence SOP"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Section / Track
                </label>
                <input
                  type="text"
                  value={courseSection}
                  onChange={(e) => setCourseSection(e.target.value)}
                  placeholder="e.g. Tier 2 · Bengaluru Batch"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Hub / Room
                </label>
                <input
                  type="text"
                  value={courseRoom}
                  onChange={(e) => setCourseRoom(e.target.value)}
                  placeholder="e.g. Digital Chowk Online"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Course Syllabus / Description
                </label>
                <input
                  type="text"
                  value={courseDescription}
                  onChange={(e) => setCourseDescription(e.target.value)}
                  placeholder="Short training scope and certification criteria…"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Review &amp; Create in Google Classroom</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Main Split View: Courses List + Selected Course Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Courses Sidebar */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Your Classes ({filteredCourses.length})
            </h4>
            <a
              href="https://classroom.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
            >
              <span>Open Classroom</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter courses or join code…"
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>

          {loadingCourses ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span>Loading Google Classroom courses…</span>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="py-8 px-3 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
              No Google Classroom courses found yet. Click <strong>New Training Course</strong> or pick a DailyJobs
              template above to create your first class.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredCourses.map((course) => {
                const isSelected = course.id === selectedCourseId;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setSelectedCourseId(course.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 line-clamp-2">
                        {course.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded shrink-0 ${
                          course.courseState === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : course.courseState === 'PROVISIONED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {course.courseState}
                      </span>
                    </div>
                    {course.section && (
                      <div className="text-[11px] text-slate-600 mt-0.5 truncate">{course.section}</div>
                    )}
                    {course.enrollmentCode && (
                      <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono font-bold text-slate-700">
                        Code: {course.enrollmentCode}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Course Detail Workspace */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          {!selectedCourse ? (
            <div className="py-16 text-center space-y-2">
              <GraduationCap className="w-10 h-10 text-emerald-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800">Select or Create a Course</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Pick a class from the left to browse announcements, assignments, reference SOP materials, topics, and
                student rosters directly inside Google Classroom.
              </p>
            </div>
          ) : (
            <>
              {/* Course Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {selectedCourse.name}
                    </h4>
                    <span className="px-2 py-0.5 text-[10px] font-extrabold rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {selectedCourse.courseState}
                    </span>
                  </div>
                  {(selectedCourse.section || selectedCourse.room) && (
                    <div className="text-xs text-slate-600">
                      {[selectedCourse.section, selectedCourse.room].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {selectedCourse.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{selectedCourse.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedCourse.enrollmentCode && (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(selectedCourse.enrollmentCode)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer"
                    >
                      {copiedCode === selectedCourse.enrollmentCode ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied {selectedCourse.enrollmentCode}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span>Join Code: {selectedCourse.enrollmentCode}</span>
                        </>
                      )}
                    </button>
                  )}
                  {selectedCourse.alternateLink && (
                    <a
                      href={selectedCourse.alternateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                    >
                      <span>Open in Classroom</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Inner Course Sub-Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    id: 'stream' as const,
                    label: `Stream (${announcements.length})`,
                    icon: Megaphone,
                  },
                  {
                    id: 'coursework' as const,
                    label: `Assignments (${courseWork.length})`,
                    icon: ClipboardCheck,
                  },
                  {
                    id: 'materials' as const,
                    label: `SOP Materials (${materials.length})`,
                    icon: BookOpen,
                  },
                  {
                    id: 'topics' as const,
                    label: `Topics (${topics.length})`,
                    icon: Tag,
                  },
                  {
                    id: 'roster' as const,
                    label: `Roster (${teachers.length + students.length})`,
                    icon: Users,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = innerTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInnerTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {loadingDetail ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Syncing course stream, assignments, materials &amp; roster…</span>
                </div>
              ) : (
                <>
                  {/* STREAM / ANNOUNCEMENTS */}
                  {innerTab === 'stream' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={handlePostAnnouncement}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                      >
                        <label className="block text-[11px] font-bold text-slate-700">
                          Post Shift Briefing or Training Announcement
                        </label>
                        <textarea
                          rows={2}
                          value={announcementText}
                          onChange={(e) => setAnnouncementText(e.target.value)}
                          placeholder="e.g. Tomorrow's 8:00 AM Bengaluru delivery batch: bring Aadhaar eKYC and verify 150 m geofence before starting."
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 resize-y"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!announcementText.trim()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Review &amp; Post Announcement</span>
                          </button>
                        </div>
                      </form>

                      {announcements.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                          No announcements in this course stream yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {announcements.map((ann) => (
                            <div
                              key={ann.id}
                              className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3"
                            >
                              <div className="space-y-1 min-w-0">
                                <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                                  {ann.text}
                                </p>
                                <div className="text-[10px] text-slate-500">
                                  {formatTimestamp(ann.updateTime || ann.creationTime)} · {ann.state}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteAnnouncement(ann)}
                                title="Delete announcement"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* COURSEWORK / ASSIGNMENTS */}
                  {innerTab === 'coursework' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleCreateCourseWork}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5"
                      >
                        <div className="text-[11px] font-bold text-slate-700">
                          Publish Practical Skill Assignment / Checklist
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            value={workTitle}
                            onChange={(e) => setWorkTitle(e.target.value)}
                            placeholder="Assignment title (e.g. Upload Live Geofence & OTP Demo)"
                            className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            value={workPoints}
                            onChange={(e) => setWorkPoints(e.target.value)}
                            placeholder="Points (100)"
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={workDesc}
                          onChange={(e) => setWorkDesc(e.target.value)}
                          placeholder="Step-by-step instructions for trainees…"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 resize-y"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!workTitle.trim()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Review &amp; Publish Assignment</span>
                          </button>
                        </div>
                      </form>

                      {courseWork.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                          No assignments created for this class yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {courseWork.map((work) => {
                            const isExpanded = expandedWorkId === work.id;
                            const subs = submissionsByWork[work.id] ?? [];
                            return (
                              <div
                                key={work.id}
                                className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-extrabold text-slate-900">
                                      {work.title}
                                    </div>
                                    {work.description && (
                                      <p className="text-xs text-slate-600 mt-0.5">{work.description}</p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] font-semibold text-slate-500">
                                      <span>{work.workType}</span>
                                      {work.maxPoints !== null && <span>· {work.maxPoints} pts</span>}
                                      {work.dueLabel && <span>· Due {work.dueLabel}</span>}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void handleInspectSubmissions(work)}
                                      className="px-2.5 py-1 text-[11px] font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                                    >
                                      {isExpanded ? 'Hide Submissions' : 'View Submissions'}
                                    </button>
                                    {work.alternateLink && (
                                      <a
                                        href={work.alternateLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-1.5 text-slate-500 hover:text-emerald-700"
                                        title="Open assignment in Google Classroom"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="pt-2 border-t border-slate-100">
                                    {loadingSubmissionsId === work.id ? (
                                      <div className="flex items-center gap-2 text-[11px] text-slate-500 py-2">
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                                        <span>Loading trainee submissions…</span>
                                      </div>
                                    ) : subs.length === 0 ? (
                                      <div className="text-[11px] text-slate-500 py-1">
                                        No student submissions recorded yet for this assignment.
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5">
                                        {subs.map((sub) => (
                                          <div
                                            key={sub.id}
                                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px]"
                                          >
                                            <span className="font-mono text-slate-700 truncate">
                                              Trainee ID: {sub.userId}
                                            </span>
                                            <div className="flex items-center gap-2 shrink-0">
                                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700">
                                                {sub.state}
                                              </span>
                                              {sub.assignedGrade !== null && (
                                                <span className="font-extrabold text-emerald-700">
                                                  Grade: {sub.assignedGrade}
                                                </span>
                                              )}
                                              {sub.late && (
                                                <span className="text-rose-600 font-bold">LATE</span>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* REFERENCE MATERIALS */}
                  {innerTab === 'materials' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleCreateMaterial}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                      >
                        <div className="text-[11px] font-bold text-slate-700">
                          Publish Reference SOP / Training Material (Non-Graded)
                        </div>
                        <input
                          type="text"
                          value={materialTitle}
                          onChange={(e) => setMaterialTitle(e.target.value)}
                          placeholder="e.g. Digital Chowk 3-Tier Verification & e-Shram Guide"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                        <textarea
                          rows={2}
                          value={materialDesc}
                          onChange={(e) => setMaterialDesc(e.target.value)}
                          placeholder="Key safety notes, SOP steps, or bilingual summary…"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 resize-y"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!materialTitle.trim()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Review &amp; Publish Material</span>
                          </button>
                        </div>
                      </form>

                      {materials.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                          No reference materials posted in this course yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {materials.map((mat) => (
                            <div
                              key={mat.id}
                              className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-extrabold text-slate-900">{mat.title}</div>
                                {mat.description && (
                                  <p className="text-xs text-slate-600 mt-0.5 whitespace-pre-wrap">
                                    {mat.description}
                                  </p>
                                )}
                                <div className="text-[10px] text-slate-500 mt-1">
                                  Updated {formatTimestamp(mat.updateTime)}
                                </div>
                              </div>
                              {mat.alternateLink && (
                                <a
                                  href={mat.alternateLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 text-slate-500 hover:text-emerald-700 shrink-0"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TOPICS */}
                  {innerTab === 'topics' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleCreateTopic}
                        className="flex flex-col sm:flex-row gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3"
                      >
                        <input
                          type="text"
                          value={topicName}
                          onChange={(e) => setTopicName(e.target.value)}
                          placeholder="New module topic (e.g. Module 1: 150 m Geofence & OTP)"
                          className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                        <button
                          type="submit"
                          disabled={!topicName.trim()}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <FolderKanban className="w-3.5 h-3.5" />
                          <span>Add Topic</span>
                        </button>
                      </form>

                      {topics.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                          No module topics created yet.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {topics.map((topic) => (
                            <div
                              key={topic.topicId}
                              className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {topic.name}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {formatTimestamp(topic.updateTime)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ROSTER & COURSE LIFECYCLE */}
                  {innerTab === 'roster' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                            Instructors / Supervisors ({teachers.length})
                          </div>
                          {teachers.length === 0 ? (
                            <p className="text-xs text-slate-500">No teachers visible.</p>
                          ) : (
                            <div className="space-y-2">
                              {teachers.map((t) => (
                                <div
                                  key={t.userId}
                                  className="flex items-center gap-2.5 bg-white p-2 rounded-lg border border-slate-200"
                                >
                                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                                    {t.fullName.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 truncate">
                                      {t.fullName}
                                    </div>
                                    {t.emailAddress && (
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {t.emailAddress}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                            Enrolled Trainees / Workers ({students.length})
                          </div>
                          {students.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Share join code{' '}
                              <span className="font-mono font-bold text-slate-800">
                                {selectedCourse.enrollmentCode || '—'}
                              </span>{' '}
                              so workers can enroll in this class.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {students.map((s) => (
                                <div
                                  key={s.userId}
                                  className="flex items-center gap-2.5 bg-white p-2 rounded-lg border border-slate-200"
                                >
                                  <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs flex items-center justify-center shrink-0">
                                    {s.fullName.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 truncate">
                                      {s.fullName}
                                    </div>
                                    {s.emailAddress && (
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {s.emailAddress}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Course State & Delete Controls (Confirmation-Gated) */}
                      <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-extrabold text-amber-950">
                            Course Lifecycle Controls
                          </div>
                          <p className="text-[11px] text-amber-900">
                            Activate a provisioned batch, archive a completed batch, or delete an archived/provisioned
                            course.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedCourse.courseState !== 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => handleToggleCourseState(selectedCourse, 'ACTIVE')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </button>
                          )}
                          {selectedCourse.courseState !== 'ARCHIVED' && (
                            <button
                              type="button"
                              onClick={() => handleToggleCourseState(selectedCourse, 'ARCHIVED')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-950 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>Archive</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteCourse(selectedCourse)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Course</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
