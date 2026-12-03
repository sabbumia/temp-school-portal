import type { Accounts } from "./_p2-accounts";
import { base, check, loginCookie, page } from "./_p2-helpers";

/** Text that only appears inside each page's protected content (never in the shared menu). */
const ADMIN_PAGES: [path: string, marker: string][] = [
  ["/admin", "School overview for today"],
  ["/admin/users", "Everyone who can sign in"],
  ["/admin/permissions", "Role defaults apply to everyone"],
  ["/admin/settings", "School profile, feature switches"],
  ["/admin/audit", "A permanent, read-only record"],
];

type Result = Awaited<ReturnType<typeof page>>;

/**
 * Pages stream, so a denied user may get HTTP 200 whose body only holds a
 * redirect (meta refresh) and NONE of the protected content. A wrong role is
 * sent to its own home, a missing permission to /forbidden. "Blocked" therefore
 * means: a real redirect/error status, or a redirect body that does not contain
 * the page's protected text.
 */
function blocked(r: Result, marker: string): boolean {
  if (r.status !== 200) return true;
  return /http-equiv="refresh"[^>]*url=\//.test(r.body) && !r.body.includes(marker);
}

const notFound = (r: Result) =>
  r.status === 404 || /NEXT_HTTP_ERROR_FALLBACK;404|This page could not be found/.test(r.body);

/** Real HTTP requests as each role: who can open what. Needs the dev server on :3000. */
export async function testHttpAccess(a: Accounts) {
  const t = await loginCookie(a.teacher.username, a.teacherPassword);
  const s = await loginCookie(a.student.username, a.student.temporaryPassword);
  const ad = await loginCookie(a.admin.username, a.admin.temporaryPassword);
  check("test users can sign in over HTTP", !!t && !!s && !!ad);
  if (!t || !s || !ad) return;

  const anon = await fetch(`${base}/admin`, { redirect: "manual" });
  check(
    "anonymous visitor on /admin is sent to the login page",
    anon.status >= 300 && anon.status < 400 && (anon.headers.get("location") ?? "").includes("/login"),
  );

  for (const [path, marker] of ADMIN_PAGES) {
    const r = await page(path, ad);
    check(`admin can open ${path}`, r.status === 200 && r.body.includes(marker), `status ${r.status}`);
  }
  const teacherHome = await page("/teacher", t);
  const studentHome = await page("/student", s);
  check("teacher can open /teacher", teacherHome.status === 200 && teacherHome.body.includes("Your day at a glance"));
  check("student can open /student", studentHome.status === 200 && studentHome.body.includes("Your school day and progress"));

  const redirectsTo = async (cookie: string, dest: string) => {
    const r = await page("/dashboard", cookie);
    return r.body.includes(`url=${dest}`) || r.location.endsWith(dest);
  };
  check("/dashboard sends a teacher to /teacher", await redirectsTo(t, "/teacher"));
  check("/dashboard sends a student to /student", await redirectsTo(s, "/student"));
  check("/dashboard sends an admin to /admin", await redirectsTo(ad, "/admin"));

  for (const [path, marker] of ADMIN_PAGES) {
    check(`teacher is blocked from ${path} and receives none of its content`, blocked(await page(path, t), marker));
    check(`student is blocked from ${path} and receives none of its content`, blocked(await page(path, s), marker));
  }
  check("student is blocked from /teacher", blocked(await page("/teacher", s), "Your day at a glance"));
  check("teacher is blocked from /student", blocked(await page("/student", t), "Your school day and progress"));
  check("admin is blocked from /teacher", blocked(await page("/teacher", ad), "Your day at a glance"));
  check("admin is blocked from /student", blocked(await page("/student", ad), "Your school day and progress"));

  for (const [who, cookie] of [["teacher", t], ["student", s], ["admin", ad]] as const) {
    const r = await page("/account", cookie);
    check(`${who} can open /account`, r.status === 200 && r.body.includes("Where you are signed in"));
  }

  // The menu is filtered on the server: other roles' links must not even be in the HTML.
  check("teacher page has no admin menu links", !teacherHome.body.includes('href="/admin/users"'));
  check("student page has no admin menu links", !studentHome.body.includes('href="/admin/audit"'));
  const adminHome = await page("/admin", ad);
  check("admin page has the Users link", adminHome.body.includes('href="/admin/users"'));

  // A malformed or unknown id must give the not-found page, never a database error or user data.
  check("malformed user id gives not-found", notFound(await page("/admin/users/not-a-uuid", ad)));
  check("unknown user id gives not-found", notFound(await page("/admin/users/00000000-0000-4000-8000-000000000000", ad)));
  check("teacher gets no user data for a real user id", blocked(await page(`/admin/users/${a.admin.id}`, t), a.admin.username));
}
