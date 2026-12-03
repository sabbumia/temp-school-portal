# Future releases

Items the blueprint marks as "Later". They are deliberately out of scope for the MVP and Release 2 build.
The data model leaves room for them, so none needs a redesign.

| Item | Why it can wait | Where it would attach |
|---|---|---|
| Guardian / parent login | Guardians have no accounts today; SMS and printed slips cover contact. | `families` is already shared by siblings. A login would link to `families.id` without changing student tables. |
| Online exams | Exams are paper-based. No online-exam tables exist by design. | New tables only; marks entry stays the source of results. |
| Online payment gateway (bKash, Nagad, cards) | Payments are recorded by the office. | `payments.method_id` and `reference_no` already hold gateway transaction IDs. |
| Mobile app | The web app is responsive down to 360 px. | Server Actions would be exposed through a versioned API. |
| Multi-branch / multi-school | One school per deployment. | Add a `school_id` to top-level tables. |
| Library, hostel, transport management | Outside the core brief. | Separate modules reusing fee heads for charges. |
| Staff payroll processing | Only salary records exist (feature flag). | Builds on `teacher_salaries`. |
| Offsite audit-log archiving automation | Monthly export is a documented manual step. | Reads `activity_logs` by month. |

Also deferred inside shipped modules: TOTP two-factor for Admin and email-link password reset (Release 2, optional).
