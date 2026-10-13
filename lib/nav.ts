import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Gift,
  GraduationCap,
  Home,
  Library,
  LayoutDashboard,
  Plus,
  Search,
  Send,
  Settings,
  UserRound,
  Users,
  Wallet,
  Newspaper,
  type LucideIcon,
} from "lucide-react";
import type { User } from "./api";
import { FEATURES } from "./features";
import type { MessageKey } from "./i18n";

export type NavItem = {
  labelKey: MessageKey;
  href: string;
  icon: LucideIcon;
};

export type NavSection = {
  labelKey?: MessageKey; // group heading; omitted = ungrouped
  items: NavItem[];
};

export type NavConfig = {
  sections: NavSection[];
  bottom: NavItem[];
  cta?: NavItem;
  /** 3-4 items for the mobile tab bar (CTA is injected in the middle). */
  mobileTabs: NavItem[];
};

/** Single source of truth for the logged-in navigation, per role. */
export function navFor(user: User): NavConfig {
  // Admins get a dedicated console, not the teacher app with an extra link.
  if (user.is_admin) {
    return {
      sections: [
        {
          items: [{ labelKey: "nav_admin_home", href: "/admin", icon: LayoutDashboard }],
        },
        {
          labelKey: "nav_group_manage",
          items: [
            { labelKey: "nav_admin_revenue", href: "/admin/revenue", icon: Wallet },
            { labelKey: "nav_admin_analytics", href: "/admin/analytics", icon: BarChart3 },
            { labelKey: "nav_admin_users", href: "/admin/users", icon: Users },
            { labelKey: "nav_admin_exams", href: "/admin/exams", icon: FileText },
            ...(FEATURES.orgs
              ? [{ labelKey: "nav_admin_orgs" as MessageKey, href: "/admin/orgs", icon: Building2 }]
              : []),
            ...(FEATURES.jobs
              ? [{ labelKey: "nav_admin_jobs" as MessageKey, href: "/admin/jobs", icon: Briefcase }]
              : []),
            { labelKey: "nav_admin_resources", href: "/admin/resources", icon: FolderOpen },
            { labelKey: "nav_admin_blog", href: "/admin/blog", icon: Newspaper },
          ],
        },
        ...(FEATURES.profiles || FEATURES.jobs
          ? [
              {
                labelKey: "nav_group_browse" as MessageKey,
                items: [
                  ...(FEATURES.profiles
                    ? [{ labelKey: "nav_teachers" as MessageKey, href: "/teachers", icon: GraduationCap }]
                    : []),
                  ...(FEATURES.jobs
                    ? [{ labelKey: "nav_jobs" as MessageKey, href: "/jobs", icon: FileText }]
                    : []),
                ],
              },
            ]
          : []),
      ],
      bottom: [
        { labelKey: "nav_teacher_tools", href: "/dashboard", icon: Home },
        { labelKey: "nav_settings", href: "/profile", icon: Settings },
      ],
      mobileTabs: [
        { labelKey: "nav_admin_home", href: "/admin", icon: LayoutDashboard },
        { labelKey: "nav_admin_users", href: "/admin/users", icon: Users },
        { labelKey: "nav_admin_revenue", href: "/admin/revenue", icon: Wallet },
      ],
    };
  }

  if (user.role === "staff") {
    return {
      sections: [
        {
          items: [{ labelKey: "nav_org_home", href: "/qurum", icon: Building2 }],
        },
        {
          labelKey: "nav_group_org",
          items: [
            { labelKey: "nav_org_members", href: "/qurum/members", icon: Users },
            { labelKey: "nav_org_library", href: "/qurum/library", icon: FolderOpen },
            { labelKey: "nav_org_jobs", href: "/qurum/jobs", icon: Briefcase },
            { labelKey: "nav_org_profile", href: "/qurum/settings", icon: UserRound },
          ],
        },
        {
          labelKey: "nav_group_browse",
          items: [
            { labelKey: "nav_teachers", href: "/teachers", icon: Search },
            { labelKey: "nav_jobs", href: "/jobs", icon: FileText },
          ],
        },
      ],
      bottom: [{ labelKey: "nav_settings", href: "/profile", icon: Settings }],
      cta: { labelKey: "nav_post_job", href: "/qurum/jobs?new=1", icon: Plus },
      mobileTabs: [
        { labelKey: "nav_org_home", href: "/qurum", icon: Building2 },
        { labelKey: "nav_org_members", href: "/qurum/members", icon: Users },
        { labelKey: "nav_org_jobs", href: "/qurum/jobs", icon: Briefcase },
      ],
    };
  }

  if (user.role === "student") {
    return {
      sections: [
        {
          items: [{ labelKey: "nav_home", href: "/student", icon: Home }],
        },
        {
          labelKey: "nav_group_studies",
          items: [
            { labelKey: "nav_student_assignments", href: "/student/assignments", icon: ClipboardCheck },
            { labelKey: "nav_student_materials", href: "/student/materials", icon: FolderOpen },
            { labelKey: "nav_classes", href: "/student/classes", icon: Users },
            { labelKey: "nav_calendar", href: "/student/calendar", icon: CalendarDays },
          ],
        },
      ],
      bottom: [{ labelKey: "nav_settings", href: "/profile", icon: Settings }],
      mobileTabs: [
        { labelKey: "nav_home", href: "/student", icon: Home },
        { labelKey: "nav_student_assignments", href: "/student/assignments", icon: ClipboardCheck },
        { labelKey: "nav_calendar", href: "/student/calendar", icon: CalendarDays },
      ],
    };
  }

  // Teacher — the AI-first core: create tests, homework, and resources.
  return {
    sections: [
      {
        items: [{ labelKey: "nav_home", href: "/dashboard", icon: Home }],
      },
      {
        labelKey: "nav_group_teaching",
        items: [
          { labelKey: "nav_exams", href: "/exams", icon: FileText },
          { labelKey: "nav_homework", href: "/homework", icon: ClipboardCheck },
          { labelKey: "nav_check", href: "/check", icon: Camera },
          { labelKey: "nav_bank", href: "/bank", icon: Library },
          // Resources (uploads) live as a tab inside Materials — no separate item.
          { labelKey: "nav_materials", href: "/materials", icon: FolderOpen },
        ],
      },
      ...(FEATURES.classes
        ? [
            {
              labelKey: "nav_group_schedule" as MessageKey,
              items: [
                { labelKey: "nav_classes" as MessageKey, href: "/classes", icon: Users },
                { labelKey: "nav_calendar" as MessageKey, href: "/calendar", icon: CalendarDays },
              ],
            },
          ]
        : []),
      // Qurum entry only for ACTIVE members — most teachers never see it.
      ...(FEATURES.orgs && user.org_memberships?.some((m) => m.status === "active")
        ? [
            {
              labelKey: "nav_group_org" as MessageKey,
              items: [{ labelKey: "nav_my_org" as MessageKey, href: "/qurum", icon: Building2 }],
            },
          ]
        : []),
      ...(FEATURES.profiles || FEATURES.jobs
        ? [
            {
              labelKey: "nav_group_career" as MessageKey,
              items: [
                ...(FEATURES.profiles
                  ? [{ labelKey: "nav_my_profile" as MessageKey, href: "/profile/public", icon: UserRound }]
                  : []),
                ...(FEATURES.jobs
                  ? [
                      { labelKey: "nav_jobs" as MessageKey, href: "/jobs", icon: Briefcase },
                      { labelKey: "nav_applications" as MessageKey, href: "/applications", icon: Send },
                    ]
                  : []),
                ...(FEATURES.profiles
                  ? [{ labelKey: "nav_teachers" as MessageKey, href: "/teachers", icon: GraduationCap }]
                  : []),
              ],
            },
          ]
        : []),
      ...(FEATURES.referrals
        ? [{ items: [{ labelKey: "nav_invite" as MessageKey, href: "/invite", icon: Gift }] }]
        : []),
    ],
    bottom: [{ labelKey: "nav_settings", href: "/profile", icon: Settings }],
    cta: { labelKey: "nav_new_exam", href: "/new", icon: Plus },
    mobileTabs: [
      { labelKey: "nav_home", href: "/dashboard", icon: Home },
      { labelKey: "nav_exams", href: "/exams", icon: FileText },
      { labelKey: "nav_homework", href: "/homework", icon: ClipboardCheck },
    ],
  };
}

/** Best-effort page title for the top bar, from the current pathname. */
export function titleKeyFor(user: User, pathname: string): MessageKey | null {
  const nav = navFor(user);
  const all: NavItem[] = [
    ...nav.sections.flatMap((s) => s.items),
    ...nav.bottom,
    ...(nav.cta ? [nav.cta] : []),
  ];
  // Longest matching prefix wins (/profile/public before /profile).
  const match = [...all]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  return match?.labelKey ?? null;
}
