export interface Role {
  level: string;
  positionTitle: string;
}

export interface Department {
  id: string;
  name: string;
  icon: string;
  roles: Role[];
}

export const departmentsConfig: Department[] = [
  {
    id: "executive-management",
    name: "Executive & Management",
    icon: "⚙️",
    roles: [
      { level: "Entry", positionTitle: "Executive Assistant" },
      { level: "Mid", positionTitle: "Office Coordinator" },
      { level: "Senior", positionTitle: "General Manager" },
      { level: "Head", positionTitle: "Director of Operations" },
      { level: "Top", positionTitle: "COO / CEO / MD" },
    ],
  },
  {
    id: "human-resources",
    name: "Human Resources (HR)",
    icon: "🧑‍💼",
    roles: [
      { level: "Intern", positionTitle: "HR Intern" },
      { level: "Junior", positionTitle: "HR Executive / HR Assistant" },
      { level: "Mid", positionTitle: "HR Associate / Recruiter / Payroll Executive" },
      { level: "Senior", positionTitle: "HR Specialist / Senior Recruiter" },
      { level: "Lead", positionTitle: "HR Lead / Training & Development Lead" },
      { level: "Manager", positionTitle: "HR Manager / Talent Acquisition Manager" },
      { level: "Senior Manager", positionTitle: "HRBP (HR Business Partner) / Senior HR Manager" },
      { level: "Head", positionTitle: "Head of HR / HR Director" },
      { level: "Executive", positionTitle: "Chief Human Resources Officer (CHRO)" },
    ],
  },
  {
    id: "finance-accounts",
    name: "Finance & Accounts",
    icon: "💰",
    roles: [
      { level: "Intern", positionTitle: "Accounts Intern" },
      { level: "Junior", positionTitle: "Accounts Executive / Billing Officer" },
      { level: "Mid", positionTitle: "Accountant / Financial Analyst" },
      { level: "Senior", positionTitle: "Senior Accountant / Senior Analyst" },
      { level: "Lead", positionTitle: "Team Lead - Accounts" },
      { level: "Manager", positionTitle: "Finance Manager / Audit Manager" },
      { level: "Senior Manager", positionTitle: "Senior Finance Manager / Controller" },
      { level: "Head", positionTitle: "Head of Finance" },
      { level: "Executive", positionTitle: "Chief Financial Officer (CFO)" },
    ],
  },
  {
    id: "it-engineering",
    name: "Information Technology (IT) / Engineering",
    icon: "🧑‍💻",
    roles: [
      { level: "Intern", positionTitle: "IT Intern / Developer Intern" },
      { level: "Junior", positionTitle: "Junior Software Developer / IT Support Executive" },
      { level: "Mid", positionTitle: "Software Engineer / Network Engineer / QA Tester" },
      { level: "Senior", positionTitle: "Senior Software Engineer / Senior QA Analyst" },
      { level: "Lead", positionTitle: "Tech Lead / Module Lead" },
      { level: "Manager", positionTitle: "IT Manager / Project Manager / Development Manager" },
      { level: "Senior Manager", positionTitle: "Program Manager / Delivery Manager" },
      { level: "Head", positionTitle: "Head of Engineering / Head of IT" },
      { level: "Executive", positionTitle: "Chief Technology Officer (CTO) / Chief Information Officer (CIO)" },
    ],
  },
  {
    id: "sales-business-development",
    name: "Sales & Business Development",
    icon: "📈",
    roles: [
      { level: "Intern", positionTitle: "Sales Intern" },
      { level: "Junior", positionTitle: "Sales Executive / Sales Representative" },
      { level: "Mid", positionTitle: "Sales Associate / Business Development Executive" },
      { level: "Senior", positionTitle: "Senior Sales Executive / Key Account Executive" },
      { level: "Lead", positionTitle: "Sales Lead / Territory Lead" },
      { level: "Manager", positionTitle: "Sales Manager / Area Sales Manager" },
      { level: "Senior Manager", positionTitle: "Regional Sales Manager / Zonal Manager" },
      { level: "Head", positionTitle: "Head of Sales / National Sales Head" },
      { level: "Executive", positionTitle: "VP Sales / Chief Revenue Officer (CRO)" },
    ],
  },
  {
    id: "marketing",
    name: "Marketing",
    icon: "📣",
    roles: [
      { level: "Intern", positionTitle: "Marketing Intern" },
      { level: "Junior", positionTitle: "Marketing Executive / Social Media Associate" },
      { level: "Mid", positionTitle: "Content Marketer / SEO Specialist / Brand Executive" },
      { level: "Senior", positionTitle: "Senior Marketing Executive / Performance Marketer" },
      { level: "Lead", positionTitle: "Brand Lead / Campaign Lead" },
      { level: "Manager", positionTitle: "Marketing Manager / Product Marketing Manager" },
      { level: "Senior Manager", positionTitle: "Senior Marketing Manager / Digital Marketing Head" },
      { level: "Head", positionTitle: "Head of Marketing / Marketing Director" },
      { level: "Executive", positionTitle: "Chief Marketing Officer (CMO)" },
    ],
  },
  {
    id: "customer-support",
    name: "Customer Support / Client Relations",
    icon: "🤝",
    roles: [
      { level: "Intern", positionTitle: "Customer Support Intern" },
      { level: "Junior", positionTitle: "Customer Support Executive / Call Center Agent" },
      { level: "Mid", positionTitle: "Client Relationship Associate / Technical Support Rep" },
      { level: "Senior", positionTitle: "Senior Support Executive / Escalation Specialist" },
      { level: "Lead", positionTitle: "Support Lead / Team Supervisor" },
      { level: "Manager", positionTitle: "Customer Service Manager / Client Relations Manager" },
      { level: "Senior Manager", positionTitle: "Customer Experience Manager" },
      { level: "Head", positionTitle: "Head of Customer Support" },
      { level: "Executive", positionTitle: "VP Customer Success / Chief Experience Officer (CXO)" },
    ],
  },
  {
    id: "research-development",
    name: "Research & Development (R&D)",
    icon: "🧪",
    roles: [
      { level: "Intern", positionTitle: "Research Intern" },
      { level: "Junior", positionTitle: "Research Assistant / Junior Scientist" },
      { level: "Mid", positionTitle: "R&D Associate / Product Development Engineer" },
      { level: "Senior", positionTitle: "Senior Scientist / Senior Engineer" },
      { level: "Lead", positionTitle: "R&D Lead / Project Lead" },
      { level: "Manager", positionTitle: "R&D Manager / Product Development Manager" },
      { level: "Senior Manager", positionTitle: "Senior R&D Manager" },
      { level: "Head", positionTitle: "Head of R&D / Innovation Head" },
      { level: "Executive", positionTitle: "Chief Innovation Officer (CINO)" },
    ],
  },
  {
    id: "operations-production",
    name: "Operations / Production",
    icon: "🏭",
    roles: [
      { level: "Intern", positionTitle: "Operations Intern" },
      { level: "Junior", positionTitle: "Operations Executive / Production Assistant" },
      { level: "Mid", positionTitle: "Operations Associate / Supply Chain Coordinator" },
      { level: "Senior", positionTitle: "Senior Operations Executive / Supervisor" },
      { level: "Lead", positionTitle: "Shift Lead / Line Lead" },
      { level: "Manager", positionTitle: "Operations Manager / Plant Manager" },
      { level: "Senior Manager", positionTitle: "Senior Operations Manager" },
      { level: "Head", positionTitle: "Head of Operations / Factory Head" },
      { level: "Executive", positionTitle: "VP Operations / COO" },
    ],
  },
  {
    id: "legal-compliance",
    name: "Legal & Compliance",
    icon: "⚖️",
    roles: [
      { level: "Intern", positionTitle: "Legal Intern" },
      { level: "Junior", positionTitle: "Legal Assistant / Compliance Executive" },
      { level: "Mid", positionTitle: "Legal Associate / Contract Specialist" },
      { level: "Senior", positionTitle: "Senior Legal Officer / Senior Compliance Analyst" },
      { level: "Lead", positionTitle: "Legal Lead / Compliance Lead" },
      { level: "Manager", positionTitle: "Legal Manager / Risk Manager" },
      { level: "Senior Manager", positionTitle: "Senior Legal Manager" },
      { level: "Head", positionTitle: "Head of Legal / Corporate Counsel" },
      { level: "Executive", positionTitle: "Chief Legal Officer (CLO)" },
    ],
  },
  {
    id: "procurement-supply-chain",
    name: "Procurement / Supply Chain / Logistics",
    icon: "🧾",
    roles: [
      { level: "Intern", positionTitle: "Procurement Intern" },
      { level: "Junior", positionTitle: "Purchase Executive / Inventory Clerk" },
      { level: "Mid", positionTitle: "Procurement Officer / Logistics Coordinator" },
      { level: "Senior", positionTitle: "Senior Procurement Officer / Supply Chain Analyst" },
      { level: "Lead", positionTitle: "Procurement Lead / Warehouse Lead" },
      { level: "Manager", positionTitle: "Procurement Manager / Logistics Manager" },
      { level: "Senior Manager", positionTitle: "Senior Supply Chain Manager" },
      { level: "Head", positionTitle: "Head of Procurement / Head of SCM" },
      { level: "Executive", positionTitle: "VP Supply Chain / Chief Procurement Officer (CPO)" },
    ],
  },
  {
    id: "administration-facilities",
    name: "Administration / Facilities",
    icon: "🧰",
    roles: [
      { level: "Intern", positionTitle: "Admin Intern" },
      { level: "Junior", positionTitle: "Office Assistant / Front Desk Executive" },
      { level: "Mid", positionTitle: "Admin Executive / Facility Coordinator" },
      { level: "Senior", positionTitle: "Senior Admin Officer / Security Supervisor" },
      { level: "Lead", positionTitle: "Admin Lead / Facility Lead" },
      { level: "Manager", positionTitle: "Admin Manager / Facility Manager" },
      { level: "Senior Manager", positionTitle: "Senior Admin Manager" },
      { level: "Head", positionTitle: "Head of Administration" },
      { level: "Executive", positionTitle: "VP Administration / Chief Administrative Officer (CAO)" },
    ],
  },
  {
    id: "quality-assurance",
    name: "Quality Assurance / Control",
    icon: "🧠",
    roles: [
      { level: "Intern", positionTitle: "QA Intern" },
      { level: "Junior", positionTitle: "Quality Inspector / QA Executive" },
      { level: "Mid", positionTitle: "Quality Analyst / Process Auditor" },
      { level: "Senior", positionTitle: "Senior QA Engineer / Senior Auditor" },
      { level: "Lead", positionTitle: "QA Lead / Test Lead" },
      { level: "Manager", positionTitle: "QA Manager / QC Manager" },
      { level: "Senior Manager", positionTitle: "Senior Quality Manager" },
      { level: "Head", positionTitle: "Head of Quality / Quality Director" },
      { level: "Executive", positionTitle: "Chief Quality Officer (CQO)" },
    ],
  },
  {
    id: "pr-communications",
    name: "Public Relations / Communications / CSR",
    icon: "🌍",
    roles: [
      { level: "Intern", positionTitle: "PR Intern / CSR Intern" },
      { level: "Junior", positionTitle: "Communications Executive / Event Coordinator" },
      { level: "Mid", positionTitle: "PR Associate / CSR Officer" },
      { level: "Senior", positionTitle: "Senior Communications Specialist" },
      { level: "Lead", positionTitle: "PR Lead / Media Lead" },
      { level: "Manager", positionTitle: "PR Manager / CSR Manager" },
      { level: "Senior Manager", positionTitle: "Senior PR Manager" },
      { level: "Head", positionTitle: "Head of Communications / CSR Head" },
      { level: "Executive", positionTitle: "VP Corporate Affairs / Chief Communications Officer (CCO)" },
    ],
  },
];

export function getDepartmentById(id: string): Department | undefined {
  return departmentsConfig.find((dept) => dept.id === id);
}

export function getRolesByDepartment(departmentId: string): Role[] {
  const department = getDepartmentById(departmentId);
  return department?.roles || [];
}

