"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { requireAuth } from "@/lib/auth";
import { applicationSchema } from "@/lib/validations/application";

type ApplicationActionResult = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const applicationIdSchema = z.uuid();

/**
 * Extract and validate application form data.
 */
function validateApplicationForm(formData: FormData) {
  const rawData = {
    company: formData.get("company"),
    jobTitle: formData.get("jobTitle"),
    location: formData.get("location"),
    jobType: formData.get("jobType"),
    applicationDate: formData.get("applicationDate"),
    status: formData.get("status"),
    salary: formData.get("salary") ?? "",
    jobUrl: formData.get("jobUrl") ?? "",
    notes: formData.get("notes") ?? "",
  };

  return applicationSchema.safeParse(rawData);
}

/**
 * Convert Zod validation issues into field errors.
 */
function getFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");

    if (!fieldErrors[field]) {
      fieldErrors[field] = [];
    }

    fieldErrors[field].push(issue.message);
  }

  return fieldErrors;
}

/**
 * CREATE APPLICATION
 */
export async function createApplication(
  formData: FormData,
): Promise<ApplicationActionResult> {
  const { supabase, userId } = await requireAuth();

  const validation = validateApplicationForm(formData);

  if (!validation.success) {
    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  const application = validation.data;

  const { error } = await supabase.from("applications").insert({
    user_id: userId,
    company_name: application.company,
    job_title: application.jobTitle,
    location: application.location,
    employment_type: application.jobType,
    application_date: application.applicationDate,
    status: application.status,
    salary: application.salary || null,
    job_url: application.jobUrl || null,
    notes: application.notes || null,
  });

  if (error) {
    console.error("Application insertion failed:", {
      code: error.code,
    });

    return {
      success: false,
      message: "Unable to save your application. Please try again.",
    };
  }

  revalidatePath("/applications");
  revalidatePath("/analytics");
  revalidatePath("/");

  return {
    success: true,
    message: "Application saved successfully!",
  };
}

/**
 * UPDATE APPLICATION
 */
export async function updateApplication(
  id: string,
  formData: FormData,
): Promise<ApplicationActionResult> {
  const { supabase, userId } = await requireAuth();

  const idValidation = applicationIdSchema.safeParse(id);

  if (!idValidation.success) {
    return {
      success: false,
      message: "Application not found.",
    };
  }

  const validation = validateApplicationForm(formData);

  if (!validation.success) {
    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  const application = validation.data;

  const { data, error } = await supabase
    .from("applications")
    .update({
      company_name: application.company,
      job_title: application.jobTitle,
      location: application.location,
      employment_type: application.jobType,
      application_date: application.applicationDate,
      status: application.status,
      salary: application.salary || null,
      job_url: application.jobUrl || null,
      notes: application.notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", idValidation.data)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Application update failed:", {
      code: error.code,
    });

    return {
      success: false,
      message: "Unable to update your application. Please try again.",
    };
  }

  if (!data) {
    return {
      success: false,
      message: "Application not found.",
    };
  }

  revalidatePath("/");
  revalidatePath("/applications");
  revalidatePath("/analytics");
  revalidatePath(`/applications/${idValidation.data}`);
  revalidatePath(`/applications/${idValidation.data}/edit`);

  return {
    success: true,
    message: "Application updated successfully!",
  };
}

/**
 * DELETE APPLICATION
 */
export async function deleteApplication(
  id: string,
): Promise<ApplicationActionResult> {
  const { supabase, userId } = await requireAuth();

  const idValidation = applicationIdSchema.safeParse(id);

  if (!idValidation.success) {
    return {
      success: false,
      message: "Application not found.",
    };
  }

  const { data, error } = await supabase
    .from("applications")
    .delete()
    .eq("id", idValidation.data)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Application deletion failed:", {
      code: error.code,
    });

    return {
      success: false,
      message: "Unable to delete your application. Please try again.",
    };
  }

  if (!data) {
    return {
      success: false,
      message: "Application not found.",
    };
  }

  revalidatePath("/");
  revalidatePath("/applications");
  revalidatePath("/analytics");
  revalidatePath(`/applications/${idValidation.data}`);
  revalidatePath(`/applications/${idValidation.data}/edit`);

  return {
    success: true,
    message: "Application deleted successfully!",
  };
}
