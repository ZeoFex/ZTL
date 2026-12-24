import type { Role } from "@/generated/prisma";

/** App route constants — single source of truth for navigation & redirects */
export const routes = {
  home: "/",
  login: "/login",
  adminLogin: "/admin/login",
  adminSetup: "/admin/setup",
  forgotPassword: "/forgot-password",
  signup: "/signup",
  signupStudent: "/signup/student",
  signupTutor: "/signup/tutor",
  signupHost: "/signup/host",
  student: {
    dashboard: "/student/dashboard",
    classes: "/student/classes",
    scheduling: "/student/scheduling",
    book: "/student/book",
    tutors: "/student/tutors",
    homework: "/student/homework",
    payments: "/student/payments",
    messages: "/student/messages",
    materials: "/student/materials",
    lectures: "/student/lectures",
    recordings: "/student/recordings",
    settings: "/student/settings",
    root: "/student",
  },
  tutor: {
    dashboard: "/tutor/dashboard",
    students: "/tutor/students",
    sessions: "/tutor/sessions",
    scheduling: "/tutor/scheduling",
    earnings: "/tutor/earnings",
    availability: "/tutor/availability",
    materials: "/tutor/materials",
    lectures: "/tutor/lectures",
    recordings: "/tutor/recordings",
    settings: "/tutor/settings",
    onboarding: "/tutor/onboarding",
    root: "/tutor",
  },
  host: {
    dashboard: "/host/dashboard",
    courses: "/host/courses",
    settings: "/host/settings",
    root: "/host",
  },
  admin: {
    dashboard: "/admin/dashboard",
    verification: "/admin/verification",
    conversations: "/admin/conversations",
    recordings: "/admin/recordings",
    programmes: "/admin/programmes",
    settings: "/admin/settings",
    root: "/admin",
  },
} as const;

export function dashboardForRole(role: Role) {
  switch (role) {
    case "ADMIN":
      return routes.admin.dashboard;
    case "TUTOR":
      return routes.tutor.dashboard;
    case "HOST":
      return routes.host.dashboard;
    case "STUDENT":
    default:
      return routes.student.dashboard;
  }
}

/** Login page for a protected area (admin uses dedicated URL). */
export function loginPathForArea(pathname: string) {
  if (pathname.startsWith(routes.admin.root)) {
    return routes.adminLogin;
  }
  return routes.login;
}

/** Build login URL with optional return path after sign-in. */
export function loginUrlWithCallback(callbackPath: string, area: "default" | "admin" = "default") {
  const base = area === "admin" ? routes.adminLogin : routes.login;
  const url = new URL(base, "http://local");
  url.searchParams.set("callbackUrl", callbackPath);
  return `${url.pathname}${url.search}`;
}

const authOnlyPaths = [
  routes.login,
  routes.adminLogin,
  routes.signup,
  routes.signupStudent,
  routes.signupTutor,
  routes.signupHost,
  routes.forgotPassword,
  routes.adminSetup,
  "/reset-password",
  "/verify-otp",
];

function isAuthOnlyPath(pathname: string) {
  return authOnlyPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

/** Only allow same-origin relative callbacks that match the user's role. */
export function safeCallbackForRole(
  callbackUrl: string | null | undefined,
  role: Role
): string | null {
  if (!callbackUrl || !callbackUrl.startsWith("/") || callbackUrl.startsWith("//")) {
    return null;
  }

  // Never send users back to a login/signup screen after auth.
  if (isAuthOnlyPath(callbackUrl.split("?")[0] ?? callbackUrl)) {
    return null;
  }

  if (callbackUrl.startsWith(routes.admin.root) && role !== "ADMIN") {
    return null;
  }
  if (
    callbackUrl.startsWith(routes.tutor.root) &&
    role !== "TUTOR" &&
    role !== "ADMIN"
  ) {
    return null;
  }
  if (callbackUrl.startsWith(routes.host.root) && role !== "HOST" && role !== "ADMIN") {
    return null;
  }
  if (
    callbackUrl.startsWith(routes.student.root) &&
    role !== "STUDENT" &&
    role !== "ADMIN"
  ) {
    return null;
  }

  return callbackUrl;
}

/** Only skip signup when the user already has that role (e.g. student → /signup/student). */
export function shouldRedirectSignupPath(pathname: string, role: Role) {
  if (pathname.startsWith(routes.signupStudent) && role === "STUDENT") {
    return true;
  }
  if (pathname.startsWith(routes.signupTutor) && role === "TUTOR") {
    return true;
  }
  if (pathname.startsWith(routes.signupHost) && role === "HOST") {
    return true;
  }
  return false;
}

export function roleAllowedOnPath(pathname: string, role: Role) {
  if (pathname.startsWith(routes.admin.root)) return role === "ADMIN";
  if (pathname.startsWith(routes.tutor.root)) return role === "TUTOR" || role === "ADMIN";
  if (pathname.startsWith(routes.host.root)) return role === "HOST" || role === "ADMIN";
  if (pathname.startsWith(routes.student.root)) {
    return role === "STUDENT" || role === "ADMIN";
  }
  if (pathname.startsWith("/classroom")) {
    return role === "STUDENT" || role === "TUTOR" || role === "HOST" || role === "ADMIN";
  }
  return true;
}

/** Roles that run a class (the host seat in the classroom). */
export function teachesClasses(role: Role | null | undefined) {
  return role === "TUTOR" || role === "HOST";
}
