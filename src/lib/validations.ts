import { z } from "zod";
import { CLINIC_TIME_SLOTS } from "@/lib/slots";

export const clinicRegisterSchema = z.object({
  clinicName: z.string().min(3, "Clinic name must be at least 3 characters"),
  location: z.string().min(2, "City / locality is required (e.g. Old Goa, Panjim)"),
  address: z.string().min(5, "Full clinic street address is required"),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Desk phone must be a 10-digit Indian mobile number"),
  email: z.string().email("Invalid clinic desk email address"),
  hours: z.string().min(3, "Consultation hours are required"),
  managerName: z.string().min(2, "Clinic coordinator name is required"),
  managerEmail: z.string().email("Invalid coordinator email address"),
  managerPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Password must contain uppercase, lowercase and a number"),
});

export const clinicLoginSchema = z.object({
  email: z.string().email("Invalid coordinator email"),
  password: z.string().min(1, "Password is required"),
});

export const patientRegisterSchema = z.object({
  clinicId: z.coerce.number().int().positive("Please choose a clinic"),
  name: z.string().min(2, "Name must be at least 2 characters").regex(/^[A-Za-z][A-Za-z\s.'-]*$/, "Name can only contain letters, spaces, dots, hyphens and apostrophes"),
  gender: z.enum(["Male", "Female", "Other"], { message: "Please select your gender" }),
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "Unknown"], {
    message: "Please select your blood group (or \"I don't know\")",
  }),
  dob: z.string().min(1, "Date of birth is required"),
  age: z.coerce.number().min(0).max(125),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Phone must be a 10-digit Indian mobile number"),
  email: z.string().email("Invalid email address"),
  address: z.string().min(5, "Address must be at least 5 characters"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Password must contain uppercase, lowercase and a number"),
  emergencyName: z.string().min(2, "Emergency contact name is required"),
  relationship: z.string().min(2, "Relationship is required"),
  emergencyPhone: z.string().regex(/^[6-9]\d{9}$/, "Emergency phone must be 10 digits"),
});

export const patientLoginSchema = z.object({
  clinicId: z.coerce.number().int().positive("Please select your clinic"),
  loginId: z.string().min(1, "Please enter your Email, Phone, or Patient ID"),
  password: z.string().min(1, "Password is required"),
});

export const doctorRegisterSchema = z.object({
  clinicId: z.coerce.number().int().positive("Please choose the clinic you practice at"),
  firstName: z.string().min(2, "First name must be at least 2 characters"),
  lastName: z.string().min(2, "Last name must be at least 2 characters"),
  dob: z.string().min(1, "Date of birth is required"),
  specialty: z.string().min(2, "Specialty is required"),
  experience: z.string().min(1, "Experience is required"),
  registrationNumber: z.string().min(4, "Medical registration number is required"),
  email: z.string().email("Invalid email address"),
  personalMobile: z.string().regex(/^[6-9]\d{9}$/, "Mobile must be 10 digits"),
  fee: z.coerce.number().min(0, "Fee must be a valid amount"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const doctorLoginSchema = z.object({
  clinicId: z.coerce.number().int().positive("Please choose your clinic"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const adminLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  accessKey: z.string().min(6, "Clinic Master Passkey is required"),
});

export const appointmentSchema = z.object({
  doctorId: z.coerce.number().min(1, "Please select a doctor"),
  appointmentDate: z.string().min(1, "Date is required"),
  appointmentTime: z
    .string()
    .min(1, "Time slot is required")
    .refine((t) => CLINIC_TIME_SLOTS.includes(t), "Please choose one of the clinic's time slots"),
  reason: z.string().min(5, "Please provide reason for visit (at least 5 characters)"),
});

export const prescriptionMedicineSchema = z.object({
  medicine_name: z.string().min(1, "Medicine name is required"),
  purpose: z.string().optional(),
  dosage: z.string().min(1, "Dosage is required (e.g., 500mg)"),
  route: z.string().min(1, "Route is required (e.g., Oral)"),
  frequency: z.string().min(1, "Frequency is required (e.g., Twice daily)"),
  duration: z.string().optional(),
});

export const prescriptionSchema = z.object({
  patientId: z.string().min(1, "Patient ID is required (e.g., PAT-...)"),
  diagnosis: z.string().min(5, "Diagnosis is required"),
  tests: z.string().optional(),
  follow_up_date: z.string().optional(),
  medicines: z.array(prescriptionMedicineSchema).min(1, "At least one medicine is required"),
});
