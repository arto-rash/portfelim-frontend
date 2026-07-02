import type { ApplicationStatus, EmploymentType } from "./api";

type EmpKey = "emp_full_time" | "emp_part_time" | "emp_contract" | "emp_tutoring";

/** Translated label for a job's employment type. */
export function employmentTypeLabel(
  t: (key: EmpKey) => string,
  type: EmploymentType | null | undefined,
): string {
  if (!type) return "";
  const keys: Record<EmploymentType, EmpKey> = {
    full_time: "emp_full_time",
    part_time: "emp_part_time",
    contract: "emp_contract",
    tutoring: "emp_tutoring",
  };
  return t(keys[type]);
}

/** Tailwind badge classes per application status. */
export function statusBadgeClasses(status: ApplicationStatus): string {
  switch (status) {
    case "accepted":
      return "bg-emerald-50 text-emerald-700";
    case "rejected":
      return "bg-red-50 text-red-700";
    case "reviewed":
      return "bg-sky-50 text-sky-700";
    default:
      return "bg-amber-50 text-amber-700";
  }
}
