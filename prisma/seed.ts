import "dotenv/config";
import { hashPassword } from "../src/lib/auth/password";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const SAMPLE_SOURCE = "EthioLearn Original Practice (Sample Content)";

const roleSpecs = [
  { key: "SUPER_ADMIN", name: "Super Administrator", isGlobal: true },
  { key: "ADMIN", name: "Platform Administrator", isGlobal: true },
  { key: "UNIVERSITY_ADMIN", name: "University Administrator", isGlobal: false },
  { key: "DEPARTMENT_ADMIN", name: "Department Administrator", isGlobal: false },
  { key: "CONTENT_MANAGER", name: "Content Manager", isGlobal: false },
  { key: "QUESTION_REVIEWER", name: "Question Reviewer", isGlobal: false },
  { key: "EXAM_MANAGER", name: "Examination Manager", isGlobal: false },
  { key: "SUPPORT_AGENT", name: "Support Agent", isGlobal: true },
  { key: "STUDENT", name: "Student", isGlobal: false },
] as const;

const permissionSpecs = [
  ["platform:manage", "platform", "manage"],
  ["users:read", "users", "read"],
  ["users:write", "users", "write"],
  ["universities:read", "universities", "read"],
  ["universities:write", "universities", "write"],
  ["academic:read", "academic", "read"],
  ["academic:write", "academic", "write"],
  ["academic:publish", "academic", "publish"],
  ["questions:read", "questions", "read"],
  ["questions:write", "questions", "write"],
  ["questions:review", "questions", "review"],
  ["exams:read", "exams", "read"],
  ["exams:write", "exams", "write"],
  ["materials:write", "materials", "write"],
  ["subscriptions:manage", "subscriptions", "manage"],
  ["payments:read", "payments", "read"],
  ["analytics:read", "analytics", "read"],
  ["analytics:advanced", "analytics", "advanced"],
  ["settings:write", "settings", "write"],
  ["tickets:manage", "tickets", "manage"],
  ["audit:read", "audit", "read"],
  ["ai:use", "ai", "use"],
] as const;

const rolePermissions: Record<string, readonly string[]> = {
  SUPER_ADMIN: permissionSpecs.map(([key]) => key),
  ADMIN: permissionSpecs.filter(([key]) => key !== "platform:manage").map(([key]) => key),
  UNIVERSITY_ADMIN: [
    "users:read",
    "users:write",
    "universities:read",
    "academic:read",
    "academic:write",
    "academic:publish",
    "questions:read",
    "exams:read",
    "analytics:read",
    "tickets:manage",
  ],
  DEPARTMENT_ADMIN: [
    "users:read",
    "users:write",
    "academic:read",
    "academic:write",
    "academic:publish",
    "questions:read",
    "questions:write",
    "exams:read",
    "analytics:read",
  ],
  CONTENT_MANAGER: ["academic:read", "questions:read", "questions:write", "materials:write"],
  QUESTION_REVIEWER: ["questions:read", "questions:review"],
  EXAM_MANAGER: ["questions:read", "exams:read", "exams:write", "analytics:read"],
  SUPPORT_AGENT: ["users:read", "tickets:manage"],
  STUDENT: ["questions:read", "exams:read", "ai:use"],
};

const planSpecs = [
  {
    key: "FREE",
    name: "Free",
    description: "Selected sample exams, limited daily practice and basic progress.",
    priceMinor: 0,
    features: [
      ["practice.questionsPerDay", 20, "DAILY", "Daily practice question allowance"],
      ["exams.archive", 0, null, "Selected sample exams only"],
      ["analytics.advanced", 0, null, "Basic performance statistics"],
      ["ai.messagesPerDay", 0, "DAILY", "AI assistant not included"],
      ["materials.premium", 0, null, "Selected learning resources"],
      ["explanations.detailed", 0, null, "Short feedback only"],
      ["ads.enabled", 1, null, "Ad-supported experience"],
    ],
  },
  {
    key: "PREMIUM",
    name: "Premium",
    description: "Full approved archive, advanced analytics, study plans and AI assistance.",
    priceMinor: 99900,
    features: [
      ["practice.questionsPerDay", 200, "DAILY", "Higher daily practice allowance"],
      ["exams.archive", 1, null, "Full approved examination archive"],
      ["analytics.advanced", 1, null, "Advanced analytics and weak-topic analysis"],
      ["ai.messagesPerDay", 30, "DAILY", "AI study assistant messages"],
      ["materials.premium", 1, null, "Premium learning materials"],
      ["explanations.detailed", 1, null, "Detailed answer explanations"],
      ["ads.enabled", 0, null, "Ad-free experience"],
    ],
  },
] as const;

type SeedQuestion = {
  prompt: string;
  correct: string;
  distractors: [string, string, string];
  explanation: string;
};

type SeedTopic = { name: string; questions: SeedQuestion[] };

type SeedCourse = {
  code: string;
  title: string;
  department: string | null;
  college: string;
  category: "EXIT" | "ENTRANCE" | "FRESHMAN";
  topics: SeedTopic[];
};

function q(prompt: string, correct: string, d1: string, d2: string, d3: string, explanation: string): SeedQuestion {
  return { prompt, correct, distractors: [d1, d2, d3], explanation };
}

const courseSpecs: SeedCourse[] = [
  {
    code: "CS401", title: "Data Structures and Algorithms", department: "CS", college: "College of Computing", category: "EXIT",
    topics: [
      { name: "Algorithm Complexity", questions: [
        q("What is the average-case time complexity of binary search on a sorted array?", "O(log n)", "O(n)", "O(n log n)", "O(1)", "Binary search halves the remaining search interval on each step, so it grows logarithmically with input size."),
        q("Which data structure gives O(1) average-time lookup by key?", "Hash table", "Linked list", "Binary tree", "Queue", "A hash table maps keys to buckets and provides constant-time average lookup when hashing is well distributed."),
      ] },
      { name: "Trees and Graphs", questions: [
        q("In a binary search tree, where does a value smaller than the current node belong?", "Left subtree", "Right subtree", "Root only", "Parent node", "The binary search tree invariant places smaller values to the left and larger values to the right."),
        q("Which traversal visits a node before its children?", "Preorder", "Postorder", "Inorder", "Level order", "Preorder processes the root first, followed by the left and right subtrees."),
      ] },
    ],
  },
  {
    code: "CS402", title: "Database Systems", department: "CS", college: "College of Computing", category: "EXIT",
    topics: [
      { name: "Relational Model", questions: [
        q("Which SQL clause filters rows before grouping?", "WHERE", "HAVING", "ORDER BY", "LIMIT", "WHERE filters individual rows; HAVING filters groups after aggregation."),
        q("What does a primary key guarantee?", "Uniqueness and non-null identity", "Sorted storage", "Automatic encryption", "Foreign key creation", "A primary key uniquely identifies each row and cannot contain null values."),
      ] },
      { name: "Normalization", questions: [
        q("Which normal form removes transitive dependencies of non-key attributes?", "Third Normal Form", "First Normal Form", "Second Normal Form", "Boyce-Codd only", "3NF removes transitive dependencies of non-key attributes on the primary key."),
        q("What is the purpose of a foreign key?", "Enforce referential integrity", "Speed up sorting", "Hide columns", "Encrypt values", "A foreign key constrains values to match a key in a related table."),
      ] },
    ],
  },
  {
    code: "SE401", title: "Software Engineering", department: "SE", college: "College of Computing", category: "EXIT",
    topics: [
      { name: "Software Process", questions: [
        q("Which model develops software in short iterative cycles with continuous feedback?", "Agile", "Waterfall", "Spiral-only", "Big bang", "Agile emphasizes iterative delivery, collaboration and frequent feedback."),
        q("What is a requirements traceability matrix used for?", "Linking requirements to design and tests", "Encrypting source code", "Scheduling payments", "Hosting files", "Traceability links each requirement to downstream artifacts so coverage can be verified."),
      ] },
      { name: "Testing", questions: [
        q("Which testing level verifies individual functions or classes in isolation?", "Unit testing", "System testing", "Acceptance testing", "Deployment testing", "Unit tests target the smallest testable units, typically functions or classes."),
        q("What does regression testing check?", "That existing behavior still works after change", "Only new features", "Only performance", "Only security", "Regression tests verify previously working behavior has not been broken by a change."),
      ] },
    ],
  },
  {
    code: "IT401", title: "Computer Networks", department: "IT", college: "College of Computing", category: "EXIT",
    topics: [
      { name: "Network Fundamentals", questions: [
        q("Which model has seven layers including Physical and Application?", "OSI reference model", "TCP/IP model", "Client-server model", "Peer-to-peer model", "The OSI model defines seven conceptual networking layers."),
        q("What is the primary role of DNS?", "Resolve names to IP addresses", "Encrypt packets", "Assign local IPs", "Compress files", "DNS maps human-readable hostnames to numeric IP addresses."),
      ] },
      { name: "Transport Layer", questions: [
        q("Which protocol is connection-oriented and provides reliable delivery?", "TCP", "UDP", "ICMP", "ARP", "TCP establishes a connection and uses acknowledgements and retransmission for reliability."),
        q("Which protocol is commonly used for reliable web page transfer?", "HTTPS", "FTP-only", "SMTP", "Telnet", "HTTPS is HTTP over TLS and is the standard secure protocol for web content."),
      ] },
    ],
  },
  {
    code: "EE401", title: "Circuit Analysis", department: "EE", college: "College of Engineering", category: "EXIT",
    topics: [
      { name: "Basic Laws", questions: [
        q("Ohm's law relates voltage, current and which quantity?", "Resistance", "Capacitance", "Frequency", "Power factor", "Ohm's law states V = I × R for a linear resistor."),
        q("Kirchhoff's current law states that current entering a junction equals current what?", "Leaving it", "Stored in it", "Doubled in it", "Flowing through voltage", "KCL follows conservation of charge at a node."),
      ] },
      { name: "AC Circuits", questions: [
        q("In a purely resistive AC circuit, voltage and current are:", "In phase", "90 degrees apart", "180 degrees apart", "Random", "Pure resistance causes no phase shift between voltage and current."),
        q("What is the unit of reactive power?", "VAR", "Watt", "Volt", "Ampere", "Reactive power is measured in volt-amperes reactive (VAR)."),
      ] },
    ],
  },
  {
    code: "CE401", title: "Structural Engineering", department: "CE", college: "College of Engineering", category: "EXIT",
    topics: [
      { name: "Statics", questions: [
        q("A body in static equilibrium has net force equal to:", "Zero", "Its weight", "Its mass", "One", "Static equilibrium requires zero resultant force and zero resultant moment."),
        q("Which support resists both horizontal and vertical translation?", "Pinned support", "Roller support", "Free end", "Simple link", "A pinned support prevents translation in both directions but allows rotation."),
      ] },
      { name: "Members", questions: [
        q("Which member carries primarily axial compression?", "Column", "Beam", "Cable", "Slab", "Columns primarily transfer compressive loads vertically."),
        q("Bending moment is typically measured in:", "Force × length", "Force only", "Length only", "Force / length", "Moment equals force multiplied by perpendicular distance from the point of interest."),
      ] },
    ],
  },
  {
    code: "ME401", title: "Thermodynamics", department: "ME", college: "College of Engineering", category: "EXIT",
    topics: [
      { name: "Laws and Processes", questions: [
        q("The first law of thermodynamics is a statement of:", "Energy conservation", "Mass conservation only", "Momentum conservation", "Entropy increase only", "The first law expresses conservation of energy for thermodynamic systems."),
        q("An isothermal process occurs at constant:", "Temperature", "Pressure", "Volume", "Entropy", "Isothermal means temperature remains unchanged."),
      ] },
      { name: "Properties", questions: [
        q("Which property measures random molecular disorder?", "Entropy", "Enthalpy", "Density", "Viscosity", "Entropy is a measure of disorder and energy dispersal."),
        q("What is the SI unit of thermodynamic temperature?", "Kelvin", "Celsius", "Fahrenheit", "Joule", "The kelvin is the SI base unit for thermodynamic temperature."),
      ] },
    ],
  },
  {
    code: "AC401", title: "Financial Accounting", department: "AC", college: "College of Business", category: "EXIT",
    topics: [
      { name: "Accounting Equation", questions: [
        q("The basic accounting equation is assets equals:", "Liabilities plus equity", "Revenue minus expense", "Cash plus debt", "Equity only", "Assets = Liabilities + Equity is the foundation of double-entry accounting."),
        q("Which statement shows financial position at a point in time?", "Balance sheet", "Income statement", "Cash flow forecast", "Trial balance", "The balance sheet reports assets, liabilities and equity on a specific date."),
      ] },
      { name: "Double Entry", questions: [
        q("In double-entry bookkeeping, every transaction affects at least:", "Two accounts", "One account", "Three accounts", "Four accounts", "Each transaction has equal debits and credits across at least two accounts."),
        q("A debit to an asset account normally:", "Increases it", "Decreases it", "Closes it", "Has no effect", "Asset balances increase with debits and decrease with credits."),
      ] },
    ],
  },
  {
    code: "MG401", title: "Principles of Management", department: "MG", college: "College of Business", category: "EXIT",
    topics: [
      { name: "Management Functions", questions: [
        q("Which function involves setting objectives and choosing actions?", "Planning", "Staffing only", "Controlling only", "Recording", "Planning defines objectives and the course of action to achieve them."),
        q("Which theory emphasizes employee needs and motivation?", "Maslow's hierarchy", "Taylor's scientific management only", "Weber's bureaucracy only", "Classical accounting", "Maslow's hierarchy organizes human needs from physiological to self-actualization."),
      ] },
      { name: "Organization", questions: [
        q("Span of control refers to:", "Number of direct reports", "Office size", "Budget period", "Product count", "Span of control is the number of subordinates a manager directly supervises."),
        q("Delegation means assigning:", "Authority and responsibility", "Only blame", "Only meetings", "Only reports", "Effective delegation transfers both authority and accountability for a task."),
      ] },
    ],
  },
  {
    code: "EC401", title: "Microeconomics", department: "EC", college: "College of Business", category: "EXIT",
    topics: [
      { name: "Demand and Supply", questions: [
        q("If price rises, quantity demanded usually:", "Falls", "Rises", "Stays the same", "Becomes negative", "The law of demand describes an inverse relationship between price and quantity demanded."),
        q("A market equilibrium occurs where:", "Quantity demanded equals quantity supplied", "Demand is zero", "Supply is maximum", "Price is zero", "At equilibrium the plans of buyers and sellers match."),
      ] },
      { name: "Elasticity", questions: [
        q("Demand is price elastic when the absolute elasticity is:", "Greater than 1", "Less than 1", "Exactly zero", "Negative infinity only", "Elastic demand means quantity changes proportionally more than price."),
        q("Which factor makes demand more elastic?", "Availability of close substitutes", "Short time horizon", "Narrow definition of the good", "High necessity", "Close substitutes let consumers switch easily when price changes."),
      ] },
    ],
  },
  {
    code: "MATH101", title: "Freshman Mathematics", department: null, college: "College of Computing", category: "FRESHMAN",
    topics: [
      { name: "Algebra", questions: [
        q("Solve for x: 2x + 6 = 14", "4", "3", "5", "10", "Subtract 6 from both sides to get 2x = 8, then divide by 2."),
        q("What is the slope of the line y = 3x + 2?", "3", "2", "1/3", "-3", "In slope-intercept form y = mx + b, the coefficient of x is the slope."),
      ] },
      { name: "Calculus Basics", questions: [
        q("What is the derivative of x² with respect to x?", "2x", "x", "x³", "2", "By the power rule, d/dx(x^n) = n x^(n-1)."),
        q("What is the integral of 2x with respect to x?", "x² + C", "2 + C", "x + C", "x³/2 + C", "Differentiating x² + C yields 2x."),
      ] },
    ],
  },
  {
    code: "PHYS101", title: "Freshman Physics", department: null, college: "College of Engineering", category: "FRESHMAN",
    topics: [
      { name: "Mechanics", questions: [
        q("Newton's second law is commonly written as:", "F = ma", "F = m/a", "F = a/m", "F = mv²", "Net force equals mass times acceleration."),
        q("What is the SI unit of work?", "Joule", "Newton", "Watt", "Pascal", "Work is force times displacement and is measured in joules."),
      ] },
    ],
  },
  {
    code: "CHEM101", title: "Freshman Chemistry", department: null, college: "College of Engineering", category: "FRESHMAN",
    topics: [
      { name: "Atomic Structure", questions: [
        q("Which particle has a negative charge?", "Electron", "Proton", "Neutron", "Alpha particle", "Electrons carry negative charge; protons are positive and neutrons are neutral."),
        q("What is the chemical symbol for sodium?", "Na", "So", "Sd", "N", "Sodium's symbol Na comes from the Latin natrium."),
      ] },
    ],
  },
  {
    code: "ENGL101", title: "Freshman Communication Skills", department: null, college: "College of Business", category: "FRESHMAN",
    topics: [
      { name: "Writing", questions: [
        q("Which sentence is a complete sentence?", "The student submitted the assignment.", "Because the exam was difficult.", "When the lecture ends.", "The results on the board.", "A complete sentence has a subject, a verb and expresses a complete thought."),
        q("What is the purpose of a topic sentence?", "State the main idea of a paragraph", "End the essay", "List references", "Ask a question only", "A topic sentence introduces the paragraph's central claim."),
      ] },
    ],
  },
  {
    code: "ENTR101", title: "University Entrance Natural Sciences", department: null, college: "College of Computing", category: "ENTRANCE",
    topics: [
      { name: "General Science", questions: [
        q("Which organelle is the site of photosynthesis?", "Chloroplast", "Mitochondrion", "Ribosome", "Nucleus", "Chloroplasts contain chlorophyll and carry out photosynthesis in plant cells."),
        q("What is the pH of a neutral solution at 25°C?", "7", "0", "14", "1", "A neutral aqueous solution has pH 7 at standard temperature."),
        q("Which planet is closest to the Sun?", "Mercury", "Venus", "Earth", "Mars", "Mercury has the smallest orbital radius in the solar system."),
      ] },
    ],
  },
];

async function upsertRolePermissions(roleId: string, keys: readonly string[], permissionIds: Map<string, string>) {
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  await prisma.rolePermission.createMany({
    data: keys.map((key) => ({ roleId, permissionId: permissionIds.get(key)! })),
  });
}

async function main() {
  const appEnv = process.env.APP_ENV ?? "development";
  const seedPassword = process.env.SEED_DEV_PASSWORD;
  if (appEnv === "production" && !seedPassword) {
    throw new Error("SEED_DEV_PASSWORD must be set before seeding outside development.");
  }
  const password = seedPassword ?? "DevPass123!";
  const passwordHash = await hashPassword(password);

  const roleIds = new Map<string, string>();
  for (const role of roleSpecs) {
    const record = await prisma.role.upsert({
      where: { key: role.key },
      update: { name: role.name, isGlobal: role.isGlobal },
      create: { key: role.key, name: role.name, isGlobal: role.isGlobal },
    });
    roleIds.set(role.key, record.id);
  }

  const permissionIds = new Map<string, string>();
  for (const [key, resource, action] of permissionSpecs) {
    const record = await prisma.permission.upsert({
      where: { key },
      update: { resource, action },
      create: { key, resource, action },
    });
    permissionIds.set(key, record.id);
  }
  for (const [roleKey, keys] of Object.entries(rolePermissions)) {
    await upsertRolePermissions(roleIds.get(roleKey)!, keys, permissionIds);
  }

  const university = await prisma.university.upsert({
    where: { name: "Demo University of Ethiopia (Sample)" },
    update: { shortName: "DUE Demo", isActive: true },
    create: { name: "Demo University of Ethiopia (Sample)", shortName: "DUE Demo", city: "Addis Ababa", region: "Addis Ababa", isActive: true },
  });

  const collegeIds = new Map<string, string>();
  for (const collegeName of ["College of Computing", "College of Engineering", "College of Business"]) {
    const record = await prisma.college.upsert({
      where: { universityId_code: { universityId: university.id, code: collegeName.replace(/[^A-Z]/g, "").slice(0, 8).toUpperCase() || "COL" } },
      update: { name: collegeName },
      create: { universityId: university.id, name: collegeName, code: collegeName.replace(/[^A-Z]/g, "").slice(0, 8).toUpperCase() || "COL" },
    });
    collegeIds.set(collegeName, record.id);
  }

  const departmentSpecs = [
    ["CS", "Computer Science", "College of Computing"],
    ["SE", "Software Engineering", "College of Computing"],
    ["IT", "Information Technology", "College of Computing"],
    ["EE", "Electrical Engineering", "College of Engineering"],
    ["CE", "Civil Engineering", "College of Engineering"],
    ["ME", "Mechanical Engineering", "College of Engineering"],
    ["AC", "Accounting", "College of Business"],
    ["MG", "Management", "College of Business"],
    ["EC", "Economics", "College of Business"],
  ] as const;

  const departmentIds = new Map<string, string>();
  for (const [code, name, college] of departmentSpecs) {
    const record = await prisma.department.upsert({
      where: { collegeId_code: { collegeId: collegeIds.get(college)!, code } },
      update: { name, universityId: university.id },
      create: { universityId: university.id, collegeId: collegeIds.get(college)!, code, name },
    });
    departmentIds.set(code, record.id);
  }

  for (const [code, name] of [["CS", "BSc Computer Science"], ["EE", "BSc Electrical Engineering"], ["AC", "BA Accounting"]] as const) {
    await prisma.program.upsert({
      where: { departmentId_code: { departmentId: departmentIds.get(code)!, code: `${code}-PROG` } },
      update: { name },
      create: { universityId: university.id, departmentId: departmentIds.get(code)!, code: `${code}-PROG`, name },
    });
  }

  const academicYearIds = new Map<number, string>();
  for (const year of [2023, 2024, 2025, 2026]) {
    const record = await prisma.academicYear.upsert({
      where: { universityId_year: { universityId: university.id, year } },
      update: { label: `${year}/${year + 1}`, isActive: year === 2026 },
      create: { universityId: university.id, year, label: `${year}/${year + 1}`, isActive: year === 2026 },
    });
    academicYearIds.set(year, record.id);
    for (const number of [1, 2]) {
      await prisma.semester.upsert({
        where: { academicYearId_number: { academicYearId: record.id, number } },
        update: { name: `Semester ${number}` },
        create: { academicYearId: record.id, number, name: `Semester ${number}` },
      });
    }
  }

  const source = await prisma.questionSource.upsert({
    where: { universityId_name: { universityId: university.id, name: SAMPLE_SOURCE } },
    update: { kind: "ORIGINAL_PRACTICE", isVerified: false, description: "Original practice questions written for EthioLearn Hub development. Not official past examination material." },
    create: { universityId: university.id, name: SAMPLE_SOURCE, kind: "ORIGINAL_PRACTICE", isVerified: false, description: "Original practice questions written for EthioLearn Hub development. Not official past examination material." },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@ethiolearn.local" },
    update: { name: "Platform Administrator", status: "ACTIVE", passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
    create: { email: "admin@ethiolearn.local", name: "Platform Administrator", status: "ACTIVE", passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
  });
  const universityAdmin = await prisma.user.upsert({
    where: { email: "university-admin@ethiolearn.local" },
    update: { name: "Demo University Administrator", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
    create: { email: "university-admin@ethiolearn.local", name: "Demo University Administrator", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
  });
  const reviewer = await prisma.user.upsert({
    where: { email: "reviewer@ethiolearn.local" },
    update: { name: "Question Reviewer", status: "ACTIVE", passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
    create: { email: "reviewer@ethiolearn.local", name: "Question Reviewer", status: "ACTIVE", passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
  });
  const freeStudent = await prisma.user.upsert({
    where: { email: "student@ethiolearn.local" },
    update: { name: "Sample Free Student", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
    create: { email: "student@ethiolearn.local", name: "Sample Free Student", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
  });
  const premiumStudent = await prisma.user.upsert({
    where: { email: "premium@ethiolearn.local" },
    update: { name: "Sample Premium Student", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
    create: { email: "premium@ethiolearn.local", name: "Sample Premium Student", status: "ACTIVE", universityId: university.id, passwordHash, emailVerified: new Date("2026-01-01T00:00:00Z") },
  });

  const userRoles: Array<[string, string, string | null]> = [
    [adminUser.id, "SUPER_ADMIN", null],
    [universityAdmin.id, "UNIVERSITY_ADMIN", university.id],
    [reviewer.id, "QUESTION_REVIEWER", university.id],
    [freeStudent.id, "STUDENT", university.id],
    [premiumStudent.id, "STUDENT", university.id],
  ];
  for (const [userId, roleKey, universityScope] of userRoles) {
    const roleId = roleIds.get(roleKey)!;
    const existing = await prisma.userRole.findFirst({ where: { userId, roleId, universityId: universityScope } });
    if (!existing) {
      await prisma.userRole.create({ data: { userId, roleId, universityId: universityScope } });
    }
  }

  await prisma.studentEnrollment.upsert({
    where: { universityId_studentId: { universityId: university.id, studentId: "SAMPLE-001" } },
    update: { userId: freeStudent.id, status: "ACTIVE" },
    create: { userId: freeStudent.id, universityId: university.id, studentId: "SAMPLE-001", status: "ACTIVE" },
  });
  await prisma.studentEnrollment.upsert({
    where: { universityId_studentId: { universityId: university.id, studentId: "SAMPLE-002" } },
    update: { userId: premiumStudent.id, status: "ACTIVE" },
    create: { userId: premiumStudent.id, universityId: university.id, studentId: "SAMPLE-002", status: "ACTIVE" },
  });

  const planIds = new Map<string, string>();
  for (const plan of planSpecs) {
    const record = await prisma.plan.upsert({
      where: { key: plan.key },
      update: {},
      create: { key: plan.key, name: plan.name, description: plan.description, priceMinor: plan.priceMinor, isActive: true, isDefault: plan.key === "FREE" },
    });
    planIds.set(plan.key, record.id);
    await prisma.planFeature.createMany({
      data: plan.features.map(([featureKey, limitValue, period, description]) => ({
        planId: record.id, featureKey, limitValue, period, description, isEnabled: limitValue !== 0,
      })),
      skipDuplicates: true,
    });
  }

  const premiumSubscription = await prisma.subscription.findFirst({ where: { userId: premiumStudent.id, planId: planIds.get("PREMIUM")! } });
  if (!premiumSubscription) {
    await prisma.subscription.create({
      data: {
        userId: premiumStudent.id,
        planId: planIds.get("PREMIUM")!,
        status: "ACTIVE",
        startsAt: new Date("2026-01-01T00:00:00Z"),
        endsAt: new Date("2027-12-31T23:59:59Z"),
        provider: "SEED",
        providerReference: "seed-premium-sample",
      },
    });
  }

  let questionIndex = 0;
  for (const spec of courseSpecs) {
    const course = await prisma.course.upsert({
      where: { universityId_code: { universityId: university.id, code: spec.code } },
      update: { title: spec.title, category: spec.category, departmentId: spec.department ? departmentIds.get(spec.department)! : null, isFreshman: spec.category === "FRESHMAN" },
      create: {
        universityId: university.id,
        departmentId: spec.department ? departmentIds.get(spec.department)! : null,
        code: spec.code,
        title: spec.title,
        category: spec.category,
        isFreshman: spec.category === "FRESHMAN",
        description: "Original sample practice content for platform development.",
      },
    });

    const questionIds: string[] = [];
    for (const topicSpec of spec.topics) {
      const topic = await prisma.topic.upsert({
        where: { courseId_name: { courseId: course.id, name: topicSpec.name } },
        update: {},
        create: { universityId: university.id, courseId: course.id, name: topicSpec.name },
      });

      for (const item of topicSpec.questions) {
        questionIndex += 1;
        const fingerprint = `${spec.code}|${item.prompt}`;
        const correctPosition = questionIndex % 4;
        let distractorIndex = 0;
        const ordered = Array.from({ length: 4 }, (_, index) =>
          index === correctPosition
            ? { text: item.correct, isCorrect: true }
            : { text: item.distractors[distractorIndex++]!, isCorrect: false },
        );
        const question = await prisma.question.upsert({
          where: { fingerprint },
          update: { text: item.prompt, status: "PUBLISHED", topicId: topic.id, sourceId: source.id, createdById: adminUser.id, publishedAt: new Date("2026-01-01T00:00:00Z") },
          create: {
            universityId: university.id,
            courseId: course.id,
            topicId: topic.id,
            sourceId: source.id,
            createdById: adminUser.id,
            type: "SINGLE_CHOICE",
            difficulty: "MEDIUM",
            status: "PUBLISHED",
            text: item.prompt,
            fingerprint,
            academicYear: 2026,
            publishedAt: new Date("2026-01-01T00:00:00Z"),
            options: { create: ordered.map((option, index) => ({ text: option.text, isCorrect: option.isCorrect, position: index })) },
            explanations: { create: [{ body: item.explanation, createdById: reviewer.id, approvedById: reviewer.id, isApproved: true }] },
          },
        });
        questionIds.push(question.id);
      }
    }

    const examTitle = spec.category === "ENTRANCE"
      ? "University Entrance — Natural Sciences Sample Practice (Original)"
      : `${spec.code} — Sample Practice Exam (Original)`;
    const exam = await prisma.exam.upsert({
      where: { universityId_title: { universityId: university.id, title: examTitle } },
      update: {
        courseId: course.id,
        category: spec.category,
        status: "PUBLISHED",
        accessPolicy: "PUBLIC",
        isPremium: false,
        questionCount: questionIds.length,
        totalMarks: questionIds.length,
        publishedAt: new Date("2026-01-01T00:00:00Z"),
        academicYearId: academicYearIds.get(2026)!,
      },
      create: {
        universityId: university.id,
        departmentId: spec.department ? departmentIds.get(spec.department)! : null,
        courseId: course.id,
        academicYearId: academicYearIds.get(2026)!,
        category: spec.category,
        title: examTitle,
        description: "Original sample practice questions created for EthioLearn Hub development. Not an official past examination paper.",
        status: "PUBLISHED",
        accessPolicy: "PUBLIC",
        durationMinutes: 30,
        questionCount: questionIds.length,
        totalMarks: questionIds.length,
        isPremium: false,
        createdById: adminUser.id,
        publishedAt: new Date("2026-01-01T00:00:00Z"),
      },
    });
    await prisma.examQuestion.deleteMany({ where: { examId: exam.id } });
    await prisma.examQuestion.createMany({
      data: questionIds.map((questionId, position) => ({ examId: exam.id, questionId, position, points: 1 })),
    });
  }

  console.log(`Seeded EthioLearn Hub: ${questionIndex} original practice questions, ${courseSpecs.length} exams, all roles and plans.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
