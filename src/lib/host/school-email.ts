/**
 * Host accounts sign up with a school email only. The email's domain tells us the
 * school, so we never ask for it. Student addresses are refused.
 */

/** Schools we can name from the domain. Any other academic domain is still accepted. */
export const KNOWN_SCHOOLS: Record<string, string> = {
  "ug.edu.gh": "University of Ghana",
  "knust.edu.gh": "Kwame Nkrumah University of Science and Technology",
  "ucc.edu.gh": "University of Cape Coast",
  "uew.edu.gh": "University of Education, Winneba",
  "uds.edu.gh": "University for Development Studies",
  "upsa.edu.gh": "University of Professional Studies, Accra",
  "upsamail.edu.gh": "University of Professional Studies, Accra",
  "gimpa.edu.gh": "Ghana Institute of Management and Public Administration",
  "ashesi.edu.gh": "Ashesi University",
  "umat.edu.gh": "University of Mines and Technology",
  "uenr.edu.gh": "University of Energy and Natural Resources",
  "uhas.edu.gh": "University of Health and Allied Sciences",
  "aamusted.edu.gh": "Akenten Appiah-Menka University of Skills Training and Entrepreneurial Development",
  "gctu.edu.gh": "Ghana Communication Technology University",
  "central.edu.gh": "Central University",
  "vvu.edu.gh": "Valley View University",
  "ktu.edu.gh": "Kumasi Technical University",
  "ttu.edu.gh": "Takoradi Technical University",
  "atu.edu.gh": "Accra Technical University",
  "htu.edu.gh": "Ho Technical University",
  "ctu.edu.gh": "Cape Coast Technical University",
  "knutsford.edu.gh": "Knutsford University",
  "wiuc-ghana.edu.gh": "Wisconsin International University College",
  "academiccity.edu.gh": "Academic City University",
  "wcoe.edu.gh": "Wiawso College of Education",
};

/** A sub-domain made of one of these words is a student mailbox, e.g. st.ug.edu.gh. */
const STUDENT_LABELS = new Set([
  "st",
  "stu",
  "std",
  "stud",
  "student",
  "students",
  "learner",
  "learners",
  "alumni",
  "alumnus",
]);

export type SchoolEmailCheck =
  | { ok: true; email: string; domain: string; schoolDomain: string; schoolName: string }
  | { ok: false; error: string };

const ACADEMIC_SUFFIX = /(^|\.)(edu|ac)(\.[a-z]{2})?$/;

function titleFromDomain(domain: string) {
  const first = domain.split(".")[0] ?? domain;
  return first.toUpperCase();
}

/**
 * Emails the owner lets in as Hosts without a school address, for trying the pages.
 * Set on the server only (HOST_EXTRA_EMAILS, comma separated), so the addresses never
 * reach the browser or the code. "name+anything@gmail.com" matches "name@gmail.com".
 */
export function isExtraHostEmail(email: string, list = process.env.HOST_EXTRA_EMAILS ?? "") {
  const allowed = list
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  const lower = email.trim().toLowerCase();
  const at = lower.lastIndexOf("@");
  const base = at > 0 ? `${lower.slice(0, at).split("+")[0]}${lower.slice(at)}` : lower;
  return allowed.includes(lower) || allowed.includes(base);
}

export function checkSchoolEmail(raw: string, extraList?: string): SchoolEmailCheck {
  const email = raw.trim().toLowerCase();
  if (typeof window === "undefined" && isExtraHostEmail(email, extraList)) {
    const domain = email.slice(email.lastIndexOf("@") + 1);
    return { ok: true, email, domain, schoolDomain: domain, schoolName: "ZTL test account" };
  }
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1 || /\s/.test(email)) {
    return { ok: false, error: "Enter your full school email address." };
  }
  const domain = email.slice(at + 1);
  if (!/^[a-z0-9.-]+$/.test(domain) || !domain.includes(".")) {
    return { ok: false, error: "Enter your full school email address." };
  }
  if (!ACADEMIC_SUFFIX.test(domain)) {
    return {
      ok: false,
      error:
        "Use the email your school gave you, for example name@ug.edu.gh. Gmail and other personal emails can't be used for a Host account.",
    };
  }

  const labels = domain.split(".");
  // Find the school's own domain: the known entry, or the label just before .edu/.ac.
  let schoolDomain: string | null = null;
  for (let index = 0; index < labels.length - 1; index += 1) {
    const candidate = labels.slice(index).join(".");
    if (KNOWN_SCHOOLS[candidate]) {
      schoolDomain = candidate;
      break;
    }
  }
  if (!schoolDomain) {
    const suffixAt = labels.findIndex((label) => label === "edu" || label === "ac");
    if (suffixAt < 1) {
      return { ok: false, error: "Use the email your school gave you, for example name@ug.edu.gh." };
    }
    schoolDomain = labels.slice(suffixAt - 1).join(".");
  }

  const subLabels = domain.slice(0, domain.length - schoolDomain.length).split(".").filter(Boolean);
  if (subLabels.some((label) => STUDENT_LABELS.has(label))) {
    return {
      ok: false,
      error:
        "This looks like a student email. Host accounts are for lecturers and teachers. Students can sign up as a student instead.",
    };
  }

  return {
    ok: true,
    email,
    domain,
    schoolDomain,
    schoolName: KNOWN_SCHOOLS[schoolDomain] ?? titleFromDomain(schoolDomain),
  };
}
