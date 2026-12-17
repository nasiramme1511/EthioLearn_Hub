# Reference analysis — ethiostudyhub.com

Inspected 2026-12-14 using headless Chrome at 1440×1000 and 390×844 plus the site's public
client bundle. Only publicly visible structure and behavior were examined. No proprietary source
code, logos, images or protected assets were copied.

## Observed information architecture

Public routes found in the client bundle:

- `/` — home
- `/exams` and `/resource` — resource/exam library
- `/exam/:examId` — exam detail and taking; practice reachable via `?mode=practice`
- `/exam/:examId/results` — results
- `/read/:resourceId` — resource reader
- `/progress`, `/profile` — learner progress and account
- `/about`, `/contact-us`, `/privacy-policy`, `/referral`, `/reset-password`
- `/admin` and admin subroutes (exams, upload, resources, review, analytics, categories, backups)

## Observed homepage content

- Header with brand, Sign In entry point and a sign-in dialog (`Sign In to Get Started`).
- Welcome section.
- Three primary category cards, each showing a count and a Browse action:
  - **Ethiopian University Exit Exams** — "Includes university department specific exit exams."
  - **Ethiopian University Entrance Exams** — entrance exam category, present as an extensible
    category even though no exams were displayed.
  - **Freshman Courses** — textbooks, chapter notes and exams.
- Search/filter UI for departments/subjects; empty state text such as
  "No departments available with published exams."
- Department → subject → exam/resource progression.
- Exam detail offers **Practice** and **Timed Exam** modes.
- Admin area manages exams, resources, review and analytics.

## Product direction derived from the reference

The homepage must be an exam-discovery surface, not an enterprise dashboard. The primary
journey is: categories → department → course/subject → year → exam detail → practice or timed
exam → result feedback. Entrance examinations are an extensible secondary category, not the
primary audience. Freshman courses are a resource library alongside the exam archive.

## Limits of inspection

The site is a client-rendered SPA backed by a remote API. Only publicly rendered text and route
names were inspected; exact private/admin layouts, authenticated dashboards and the precise
appearance of timed exam screens were not verifiable without credentials. Where the reference
could not be inspected, EthioLearn Hub implements the functional equivalent described in the
product directive rather than claiming visual fidelity.
