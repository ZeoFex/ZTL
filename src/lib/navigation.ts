export type NavIconName =
  | "layout-dashboard"
  | "book-open"
  | "calendar"
  | "users"
  | "credit-card"
  | "message-square"
  | "settings"
  | "wallet"
  | "file-text"
  | "shield"
  | "bar-chart"
  | "flag"
  | "clipboard-list"
  | "video"
  | "library";

export interface NavItemConfig {
  href: string;
  label: string;
  icon: NavIconName;
}

export const studentNav: NavItemConfig[] = [
  { href: "/student/dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { href: "/student/scheduling", label: "Scheduling sessions", icon: "video" },
  { href: "/student/classes", label: "Booking sessions", icon: "book-open" },
  { href: "/student/book", label: "Book Session", icon: "calendar" },
  { href: "/student/tutors", label: "Tutors", icon: "users" },
  { href: "/student/homework", label: "Homework", icon: "clipboard-list" },
  { href: "/student/groups", label: "Study groups", icon: "users" },
  { href: "/student/courses", label: "Courses", icon: "book-open" },
  { href: "/student/payments", label: "Payments", icon: "credit-card" },
  { href: "/student/messages", label: "Messages", icon: "message-square" },
  { href: "/student/materials", label: "Materials", icon: "file-text" },
  { href: "/student/library", label: "ZTL Library", icon: "library" },
  { href: "/student/lectures", label: "Lectures", icon: "video" },
  { href: "/student/recordings", label: "Recordings", icon: "video" },
  { href: "/student/settings", label: "Settings", icon: "settings" },
];

export const tutorNav: NavItemConfig[] = [
  { href: "/tutor/dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { href: "/tutor/students", label: "Students", icon: "users" },
  { href: "/tutor/messages", label: "Messages", icon: "message-square" },
  { href: "/tutor/scheduling", label: "Scheduling sessions", icon: "video" },
  { href: "/tutor/sessions", label: "Booking sessions", icon: "book-open" },
  { href: "/tutor/group-invites", label: "Group invites", icon: "users" },
  { href: "/tutor/earnings", label: "Earnings", icon: "wallet" },
  { href: "/tutor/availability", label: "Availability", icon: "calendar" },
  { href: "/tutor/materials", label: "Materials", icon: "file-text" },
  { href: "/tutor/library", label: "ZTL Library", icon: "library" },
  { href: "/tutor/lectures", label: "Lectures", icon: "video" },
  { href: "/tutor/recordings", label: "Recordings", icon: "video" },
  { href: "/tutor/settings", label: "Settings", icon: "settings" },
];

export const hostNav: NavItemConfig[] = [
  { href: "/host/dashboard", label: "Classes", icon: "layout-dashboard" },
  { href: "/host/courses", label: "Courses", icon: "book-open" },
  { href: "/host/recordings", label: "Recordings", icon: "video" },
  { href: "/host/settings", label: "Settings", icon: "settings" },
];

export const adminNav: NavItemConfig[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/account-deletions", label: "Account deletions", icon: "shield" },
  { href: "/admin/conversations", label: "Conversations", icon: "message-square" },
  { href: "/admin/verification", label: "Verification", icon: "shield" },
  { href: "/admin/recordings", label: "Recordings", icon: "video" },
  { href: "/admin/programmes", label: "Programmes", icon: "book-open" },
  { href: "/admin/library", label: "ZTL Library", icon: "library" },
  { href: "/admin/payments", label: "Payments", icon: "credit-card" },
  { href: "/admin/class-size", label: "Class size", icon: "users" },
  { href: "/admin/class-reports", label: "Class reports", icon: "flag" },
  { href: "/admin/reports", label: "Analytics", icon: "bar-chart" },
  { href: "/admin/cms", label: "CMS", icon: "clipboard-list" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

/** Sub-admins: tutor review only */
export const subAdminNav: NavItemConfig[] = [
  { href: "/admin/conversations", label: "Conversations", icon: "message-square" },
  { href: "/admin/verification", label: "Verification", icon: "shield" },
];

export function navForAdminTier(tier: "SUPERADMIN" | "SUBADMIN" | null | undefined) {
  return tier === "SUBADMIN" ? subAdminNav : adminNav;
}
