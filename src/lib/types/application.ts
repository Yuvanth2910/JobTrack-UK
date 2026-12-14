import type {
  ApplicationStatus,
  EmploymentType,
} from "@/lib/validations/application";

export type Application = {
  id: string;
  user_id: string;
  company_name: string;
  job_title: string;
  location: string | null;
  employment_type: EmploymentType | null;
  application_date: string;
  status: ApplicationStatus;
  salary: string | null;
  job_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationSort = "newest" | "oldest";

export type ApplicationFilters = {
  search: string;
  status: ApplicationStatus | "all";
  type: EmploymentType | "all";
  sort: ApplicationSort;
  page: number;
};

export type PaginatedApplications = {
  applications: Application[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
};
