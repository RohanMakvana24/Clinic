import { clinic } from "./clinic-data";

export const chapters = [
  {
    tab: "About",
    title: "About the Doctor",
    body: `Meet ${clinic.doctor}, ${clinic.degree}, at Aastha Clinic in Rajkot. Discover the clinic and discuss your healthcare concerns during a consultation.`,
    themes: [
      "Personal Attention",
      "Thoughtful Consultation",
      "Everyday Well-being",
    ],
  },
  {
    tab: "Approach",
    title: "Care That Begins With Listening.",
    body: "Start with your concerns. Discuss your healthcare needs, ask questions and agree on appropriate follow-up.",
    themes: ["Individual Concerns", "Clear Communication", "Follow-up Care"],
  },
  {
    tab: "Clinic",
    title: "Healthcare, Closer to Home.",
    body: "Aastha Clinic · " + clinic.address,
    themes: [],
  },
  {
    tab: "Vision",
    title: "Care With A Human Touch.",
    body: "A welcoming space for conversations about health, everyday well-being, and individual healthcare needs.",
    themes: [],
  },
];
export const directions =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent("Aastha Clinic, " + clinic.address);
export const actionLabel = (i: number) =>
  i === 2 ? "Get Directions" : "Book Consultation";
