import { z } from "zod";

export const checklistSchema = z.object({
  firstName: z.string().trim().min(1, "Please enter your first name.").max(100),
  email: z.string().trim().email("Please enter a valid email address.").max(255).transform(value => value.toLowerCase()),
  marketingConsent: z.boolean().default(false),
});