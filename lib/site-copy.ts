import { clinic } from "./clinic-data";
import type { TestimonialType } from "@/components/ui/chanhdai-testimonials-02";
export type FaqCategory = "All" | "Visits" | "Medicines" | "Care";

export type FaqItem = {
  id: string;
  label: string;
  category: Exclude<FaqCategory, "All">;
  q: string;
  a: string;
  note?: string;
  tags: string;
  related: readonly number[];
};

// Demo copy: general guidance, awaiting the doctor's review.
export const FAQS: readonly FaqItem[] = [
  {
    id: "appointments",
    label: "Appointments",
    category: "Visits",
    q: "Do I need an appointment?",
    a: "Booking ahead keeps your waiting time short. Send a request from the Contact section; walk-ins are seen during clinic hours when time allows.",
    note: `${clinic.weekdays} · ${clinic.sunday}`,
    tags: "book booking slot walk in timing hours open",
    related: [1, 6],
  },
  {
    id: "first-visit",
    label: "First visit",
    category: "Visits",
    q: "How long does a first consultation take?",
    a: "Longer than a follow-up. Homeopathic case-taking covers your symptoms, history, sleep, appetite and mood, so plan for some extra time. Follow-ups are shorter.",
    tags: "time duration long minutes case taking",
    related: [6, 4],
  },
  {
    id: "medicines",
    label: "Medicines",
    category: "Medicines",
    q: "Can I keep taking my current medicines?",
    a: "Do not stop any medicine another doctor has prescribed without speaking to them first. Tell the doctor about everything you take, so your treatment can be planned around it.",
    tags: "allopathy tablets stop continue together other",
    related: [6, 3],
  },
  {
    id: "diet",
    label: "Diet",
    category: "Medicines",
    q: "Are there food rules with remedies?",
    a: "Some remedies come with simple instructions, such as leaving a gap after eating or drinking before a dose. The doctor will tell you exactly what applies to you.",
    tags: "food eat drink coffee onion garlic restrictions dose",
    related: [4, 2],
  },
  {
    id: "results",
    label: "Results",
    category: "Care",
    q: "How soon will I feel better?",
    a: "It differs from person to person, and depends on the complaint and how long you have had it. Your progress is reviewed at every follow-up visit.",
    tags: "results improve better quick fast follow up progress",
    related: [1, 3],
  },
  {
    id: "age-groups",
    label: "Age groups",
    category: "Care",
    q: "Can children and older adults be seen?",
    a: "The doctor assesses every patient individually. A parent or guardian should come with children, and older patients are welcome to bring a family member.",
    tags: "kids child baby elderly senior parents family",
    related: [0, 2],
  },
  {
    id: "what-to-bring",
    label: "What to bring",
    category: "Visits",
    q: "What should I bring to my visit?",
    a: "Previous reports, prescriptions and a list of medicines you take now. A note of when your symptoms began and what changes them helps too.",
    tags: "documents reports prescription papers carry",
    related: [1, 2],
  },
  {
    id: "emergencies",
    label: "Emergencies",
    category: "Care",
    q: "What if it is an emergency?",
    a: "For a medical emergency, go to the nearest hospital or call 108 straight away. The clinic is for consultations during its working hours.",
    tags: "urgent emergency ambulance accident 108 serious",
    related: [0, 5],
  },
];

export const PATIENT_REVIEWS_ROW_1: TestimonialType[] = [
  {
    authorName: "Bhavesh Patel",
    authorTagline: "Chronic Care · Rajkot",
    category: "Chronic Care",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Dr. Sagar actually takes time to listen to the whole history instead of rushing through a two-minute prescription.",
  },
  {
    authorName: "Neha Joshi",
    authorTagline: "Child Health · Chandreshnagar",
    category: "Child Health",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Our son used to catch frequent colds every winter. The gentle treatment plan and calm guidance helped our family breathe easier.",
  },
  {
    authorName: "Rakesh Makwana",
    authorTagline: "Skin & Allergy · Rajkot",
    category: "Skin & Allergy",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Clear explanations about dosage, realistic timelines and follow-ups. No tall claims — just thoughtful, steady care.",
  },
  {
    authorName: "Komal Mehta",
    authorTagline: "Family Care · Mavdi",
    category: "Family Care",
    avatarTone: "bg-[#ebe2de] text-[#6c4134]",
    verified: true,
    quote:
      "Three generations of our house visit Aastha Clinic. It feels calm, organized and easy to talk openly about any concern.",
  },
  {
    authorName: "Dipak Gohil",
    authorTagline: "Chronic Care · Rajkot",
    category: "Chronic Care",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "My first consultation covered sleep, appetite and stress triggers too. That detailed attention made a real difference.",
  },
  {
    authorName: "Priya Trivedi",
    authorTagline: "Skin & Allergy · Nana Mava",
    category: "Skin & Allergy",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Every follow-up review felt genuinely attentive. My seasonal skin flare-ups are far more manageable now.",
  },
];

export const PATIENT_REVIEWS_ROW_2: TestimonialType[] = [
  {
    authorName: "Mitesh Solanki",
    authorTagline: "Family Care · Mayani Chowk",
    category: "Family Care",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Clean clinic right near Mayani Chowk and very courteous staff. You never feel hurried when asking questions.",
  },
  {
    authorName: "Aarti Pandya",
    authorTagline: "Child Health · Rajkot",
    category: "Child Health",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Dr. Vijay explains remedies in plain Gujarati and English so parents actually understand what to observe at home.",
  },
  {
    authorName: "Sanjay Bhatt",
    authorTagline: "Chronic Care · Kalawad Road",
    category: "Chronic Care",
    avatarTone: "bg-[#ebe2de] text-[#6c4134]",
    verified: true,
    quote:
      "I appreciated how carefully my existing medicines were noted before starting anything new. Very responsible approach.",
  },
  {
    authorName: "Foram Jadeja",
    authorTagline: "Skin & Allergy · Rajkot",
    category: "Skin & Allergy",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Dust allergy bothered me for years. Consistent follow-ups and practical daily advice helped settle it gently.",
  },
  {
    authorName: "Jignesh Vora",
    authorTagline: "Family Care · Rajkot",
    category: "Family Care",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Simple instructions, fair timings morning and evening, and honest guidance on when a follow-up is really needed.",
  },
  {
    authorName: "Payal Chauhan",
    authorTagline: "Child Health · Gundawadi",
    category: "Child Health",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Our daughter actually looks forward to her visits here. Calm, warm and patient with young kids every time.",
  },
];
