import { BookOpenCheck, CalendarCheck, GraduationCap, ShieldCheck, Wallet } from "lucide-react";

const FEATURES = [
  { icon: CalendarCheck, title: "Attendance", text: "Daily marking in a few taps" },
  { icon: BookOpenCheck, title: "Exams & results", text: "Marks, grades and report cards" },
  { icon: Wallet, title: "Fees", text: "Collections and dues at a glance" },
  { icon: ShieldCheck, title: "Secure access", text: "Role-based permissions for everyone" },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <aside className="hero-surface relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <span aria-hidden className="absolute -top-24 -right-24 size-80 animate-pulse rounded-full bg-white/10 blur-3xl" />
        <span aria-hidden className="absolute -bottom-32 -left-16 size-96 rounded-full bg-white/5 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight">School Management System</span>
        </div>
        <div className="relative space-y-8">
          <div className="space-y-3">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance">
              Everything your school needs, in one place.
            </h2>
            <p className="max-w-md text-white/70">
              Students, attendance, exams, fees and notices, organised for admins, teachers and students.
            </p>
          </div>
          <ul className="grid max-w-lg gap-3 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <li
                key={f.title}
                style={{ animationDelay: `${i * 90}ms` }}
                className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-700"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <f.icon className="size-4" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-medium">{f.title}</span>
                  <span className="block text-xs text-white/65">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">Secure sign-in. Your data stays private.</p>
      </aside>

      <section className="relative flex items-center justify-center bg-muted/30 bg-[radial-gradient(40rem_24rem_at_50%_-10%,oklch(0.62_0.16_262/0.12),transparent_60%)] p-4 sm:p-8">
        <div className="w-full max-w-sm space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-700">
          <div className="flex flex-col items-center gap-2 text-center lg:hidden">
            <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg shadow-primary/30">
              <GraduationCap className="size-6" aria-hidden />
            </div>
            <p className="text-xl font-semibold">School Management System</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
