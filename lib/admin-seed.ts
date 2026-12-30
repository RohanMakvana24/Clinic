import {
  addDaysISO,
  formatId,
  maskIndianPhone,
} from "./admin-format";
import type {
  ActivityLog,
  Appointment,
  AppointmentStatus,
  AppointmentType,
  CasePaper,
  ClinicNotification,
  ClinicStoreState,
  Doctor,
  DoctorNote,
  Expense,
  ExpenseCategory,
  FollowUp,
  FollowUpStatus,
  Invoice,
  InvoiceLineItem,
  Medicine,
  Patient,
  PatientDocument,
  Payment,
  PaymentMethod,
  Prescription,
  QueueToken,
  StaffMember,
  Supplier,
  VitalRecord,
} from "./admin-types";

export const CLINIC_STORE_VERSION = 4;

const GUJARATI_PATIENTS: ReadonlyArray<{
  name: string;
  gender: "Female" | "Male";
  age: number;
  area: string;
  city: string;
}> = [
  { name: "Priya Patel", gender: "Female", age: 34, area: "Chandreshnagar", city: "Rajkot" },
  { name: "Rajesh Mehta", gender: "Male", age: 52, area: "Kalawad Road", city: "Rajkot" },
  { name: "Ananya Desai", gender: "Female", age: 29, area: "Raiya Road", city: "Rajkot" },
  { name: "Kiran Joshi", gender: "Male", age: 41, area: "University Road", city: "Rajkot" },
  { name: "Meera Shah", gender: "Female", age: 37, area: "Amin Marg", city: "Rajkot" },
  { name: "Vikram Gohil", gender: "Male", age: 46, area: "Mavdi", city: "Rajkot" },
  { name: "Neha Trivedi", gender: "Female", age: 24, area: "Nana Mava", city: "Rajkot" },
  { name: "Suresh Parmar", gender: "Male", age: 58, area: "Bhaktinagar", city: "Rajkot" },
  { name: "Kavita Bhatt", gender: "Female", age: 33, area: "Yagnik Road", city: "Rajkot" },
  { name: "Amit Solanki", gender: "Male", age: 39, area: "Gondal Road", city: "Rajkot" },
  { name: "Dipti Vyas", gender: "Female", age: 45, area: "Kotecha Chowk", city: "Rajkot" },
  { name: "Hitesh Pandya", gender: "Male", age: 36, area: "150 Feet Ring Road", city: "Rajkot" },
  { name: "Riddhi Chauhan", gender: "Female", age: 27, area: "Sadhu Vasvani Road", city: "Rajkot" },
  { name: "Nilesh Jadeja", gender: "Male", age: 48, area: "Astron Chowk", city: "Rajkot" },
  { name: "Bhumi Makwana", gender: "Female", age: 31, area: "Chandreshnagar", city: "Rajkot" },
  { name: "Prakash Rathod", gender: "Male", age: 61, area: "Jubilee Garden", city: "Rajkot" },
  { name: "Sonal Dave", gender: "Female", age: 42, area: "Raiya Chokdi", city: "Rajkot" },
  { name: "Jignesh Barot", gender: "Male", age: 35, area: "Kalawad Road", city: "Rajkot" },
  { name: "Heena Thakkar", gender: "Female", age: 50, area: "Indira Circle", city: "Rajkot" },
  { name: "Manish Vaghela", gender: "Male", age: 44, area: "Saurashtra Kala Kendra", city: "Rajkot" },
  { name: "Pooja Chudasama", gender: "Female", age: 26, area: "Mavdi Main Road", city: "Rajkot" },
  { name: "Dipak Kothari", gender: "Male", age: 55, area: "Race Course Road", city: "Rajkot" },
  { name: "Kinjal Parikh", gender: "Female", age: 32, area: "Nirmala Convent Road", city: "Rajkot" },
  { name: "Chetan Modha", gender: "Male", age: 38, area: "Tagore Road", city: "Rajkot" },
  { name: "Shraddha Shukla", gender: "Female", age: 28, area: "Madhapar", city: "Rajkot" },
  { name: "Bharat Dholakia", gender: "Male", age: 63, area: "Sadar Bazar", city: "Rajkot" },
  { name: "Falguni Sanghavi", gender: "Female", age: 47, area: "Nana Mava Circle", city: "Rajkot" },
  { name: "Mayur Rathva", gender: "Male", age: 30, area: "Bhaktinagar Circle", city: "Rajkot" },
  { name: "Jigna Kanani", gender: "Female", age: 36, area: "University Road", city: "Rajkot" },
  { name: "Ramesh Gondaliya", gender: "Male", age: 59, area: "Kothariya Road", city: "Rajkot" },
  { name: "Tejal Vasani", gender: "Female", age: 25, area: "Mayani Chowk", city: "Rajkot" },
  { name: "Ashish Savaliya", gender: "Male", age: 43, area: "Raiya Road", city: "Rajkot" },
  { name: "Pinal Bhalodia", gender: "Female", age: 33, area: "Amin Marg", city: "Rajkot" },
  { name: "Gaurav Doshi", gender: "Male", age: 34, area: "KKV Hall", city: "Rajkot" },
  { name: "Nipa Upadhyay", gender: "Female", age: 49, area: "Gondal Road", city: "Rajkot" },
  { name: "Ketan Tank", gender: "Male", age: 40, area: "Kotecha Nagar", city: "Rajkot" },
  { name: "Hetal Zala", gender: "Female", age: 38, area: "Panchvati Main Road", city: "Rajkot" },
  { name: "Sandip Dobariya", gender: "Male", age: 31, area: "Greenland Chowk", city: "Rajkot" },
  { name: "Mitali Oza", gender: "Female", age: 29, area: "Race Course Ring Road", city: "Rajkot" },
  { name: "Harishbhai Patel", gender: "Male", age: 66, area: "Morbi Road", city: "Rajkot" },
  { name: "Vaishali Jadeja", gender: "Female", age: 41, area: "Kalawad Road", city: "Rajkot" },
  { name: "Bhavesh Nakum", gender: "Male", age: 37, area: "Mavdi", city: "Rajkot" },
  { name: "Dhara Goswami", gender: "Female", age: 23, area: "Nana Mava", city: "Rajkot" },
  { name: "Paresh Bhuva", gender: "Male", age: 51, area: "Vavdi", city: "Rajkot" },
  { name: "Sejal Kotecha", gender: "Female", age: 35, area: "Yagnik Road", city: "Rajkot" },
  { name: "Tushar Radadiya", gender: "Male", age: 28, area: "150 Feet Ring Road", city: "Rajkot" },
  { name: "Kruti Lakhani", gender: "Female", age: 30, area: "Chandreshnagar", city: "Rajkot" },
  { name: "Devendra Vora", gender: "Male", age: 54, area: "Astron Chowk", city: "Rajkot" },
  { name: "Bansi Chavda", gender: "Female", age: 27, area: "Sadhu Vasvani Road", city: "Rajkot" },
  { name: "Mehul Gajjar", gender: "Male", age: 45, area: "Indira Circle", city: "Rajkot" },
];

const BLOOD_GROUPS: ReadonlyArray<Patient["bloodGroup"]> = [
  "O+",
  "B+",
  "A+",
  "AB+",
  "O-",
  "B-",
  "A-",
  "AB-",
];

const ALLERGIES = [
  "None reported",
  "None reported",
  "Dust & pollen",
  "None reported",
  "Penicillin",
  "Seasonal rhinitis",
  "Lactose sensitive",
];

const COMPLAINTS: ReadonlyArray<{
  complaint: string;
  duration: string;
  diagnosis: string;
  remedy: string;
}> = [
  {
    complaint: "Recurring morning migraine with light sensitivity",
    duration: "6 months",
    diagnosis: "Migraine without aura",
    remedy: "Belladonna 200C + Natrum Mur 30C review",
  },
  {
    complaint: "Seasonal allergic rhinitis and sneezing",
    duration: "2 weeks",
    diagnosis: "Allergic rhinitis",
    remedy: "Arsenicum Album 30C, BD for 7 days",
  },
  {
    complaint: "Chronic acidity and bloating after meals",
    duration: "4 months",
    diagnosis: "Functional dyspepsia",
    remedy: "Nux Vomica 200C HS + Carbo Veg 30C",
  },
  {
    complaint: "Joint stiffness in knees, worse in cold morning",
    duration: "1 year",
    diagnosis: "Early osteoarthritis symptoms",
    remedy: "Rhus Tox 200C, OD with gentle mobility advice",
  },
  {
    complaint: "Recurrent dry skin patches on forearms",
    duration: "8 months",
    diagnosis: "Atopic eczema",
    remedy: "Sulphur 200C single dose + Calendula ointment",
  },
  {
    complaint: "Stress-related insomnia and mental fatigue",
    duration: "3 months",
    diagnosis: "Sleep disturbance",
    remedy: "Kali Phos 6X TDS + Coffea Cruda 30C",
  },
  {
    complaint: "Dry spasmodic cough, worse at night",
    duration: "10 days",
    diagnosis: "Acute bronchitis",
    remedy: "Bryonia Alba 30C + Drosera 30C",
  },
  {
    complaint: "Frequent sinus headache and nasal congestion",
    duration: "5 weeks",
    diagnosis: "Chronic sinusitis",
    remedy: "Kali Bichromicum 30C BD",
  },
  {
    complaint: "Irregular menstrual cycle and lower back discomfort",
    duration: "6 months",
    diagnosis: "Hormonal imbalance",
    remedy: "Pulsatilla 200C constitutional follow-up",
  },
  {
    complaint: "Recurrent hair fall with dandruff",
    duration: "5 months",
    diagnosis: "Telogen effluvium",
    remedy: "Thuja 200C weekly + Phosphorus 30C",
  },
];

const REMEDIES: ReadonlyArray<{
  name: string;
  potency: string;
  form: Medicine["form"];
  packSize: string;
  price: number;
}> = [
  { name: "Arsenicum Album", potency: "30C", form: "Dilution", packSize: "30 ml", price: 145 },
  { name: "Arnica Montana", potency: "200C", form: "Dilution", packSize: "30 ml", price: 165 },
  { name: "Belladonna", potency: "200C", form: "Dilution", packSize: "30 ml", price: 150 },
  { name: "Bryonia Alba", potency: "30C", form: "Dilution", packSize: "30 ml", price: 140 },
  { name: "Nux Vomica", potency: "200C", form: "Dilution", packSize: "30 ml", price: 155 },
  { name: "Pulsatilla Nigricans", potency: "200C", form: "Dilution", packSize: "30 ml", price: 160 },
  { name: "Sulphur", potency: "200C", form: "Globules", packSize: "15 g", price: 95 },
  { name: "Rhus Toxicodendron", potency: "200C", form: "Dilution", packSize: "30 ml", price: 150 },
  { name: "Chamomilla", potency: "30C", form: "Globules", packSize: "15 g", price: 90 },
  { name: "Calcarea Carbonica", potency: "200C", form: "Dilution", packSize: "30 ml", price: 165 },
  { name: "Sepia", potency: "200C", form: "Dilution", packSize: "30 ml", price: 170 },
  { name: "Lycopodium", potency: "200C", form: "Dilution", packSize: "30 ml", price: 165 },
  { name: "Ignatia Amara", potency: "200C", form: "Dilution", packSize: "30 ml", price: 155 },
  { name: "Gelsemium", potency: "30C", form: "Dilution", packSize: "30 ml", price: 135 },
  { name: "Kali Phosphoricum", potency: "6X", form: "Biochemic", packSize: "25 g", price: 110 },
  { name: "Thuja Occidentalis", potency: "200C", form: "Dilution", packSize: "30 ml", price: 160 },
  { name: "Natrum Muriaticum", potency: "30C", form: "Biochemic", packSize: "25 g", price: 105 },
  { name: "Ferrum Phosphoricum", potency: "6X", form: "Biochemic", packSize: "25 g", price: 110 },
  { name: "Carbo Vegetabilis", potency: "30C", form: "Dilution", packSize: "30 ml", price: 140 },
  { name: "Kali Bichromicum", potency: "30C", form: "Dilution", packSize: "30 ml", price: 145 },
  { name: "Coffea Cruda", potency: "30C", form: "Dilution", packSize: "30 ml", price: 150 },
  { name: "Drosera Rotundifolia", potency: "30C", form: "Dilution", packSize: "30 ml", price: 145 },
  { name: "Phosphorus", potency: "30C", form: "Dilution", packSize: "30 ml", price: 155 },
  { name: "Silicea", potency: "6X", form: "Biochemic", packSize: "25 g", price: 115 },
  { name: "Magnesia Phosphorica", potency: "6X", form: "Biochemic", packSize: "25 g", price: 112 },
  { name: "Calendula Officinalis", potency: "Q", form: "Mother Tincture", packSize: "30 ml", price: 185 },
  { name: "Berberis Vulgaris", potency: "Q", form: "Mother Tincture", packSize: "30 ml", price: 195 },
  { name: "Passiflora Incarnata", potency: "Q", form: "Mother Tincture", packSize: "30 ml", price: 190 },
  { name: "Calendula Healing Cream", potency: "5%", form: "Ointment", packSize: "25 g", price: 125 },
  { name: "Aconitum Napellus", potency: "30C", form: "Drops", packSize: "20 ml", price: 130 },
];

export function clinicProfile(): Doctor {
  return {
    id: "DOC-001",
    name: "Dr. Vijay J. Sagar",
    degree: "BHMS",
    registrationNo: "GJ-HOM-14286",
    specialization: "Classical Homeopathy",
    email: "admin@aasthaclinic.demo",
    phone: "+91 98••• ••101",
    clinicName: "Aastha Clinic",
    city: "Rajkot, Gujarat",
  };

}

// Used only to identify rows installed by older demo releases.
export function createSeedClinicState(now = new Date()): ClinicStoreState {
  const today = addDaysISO(now, 0);
  const doctor = clinicProfile();
  const staff: StaffMember[] = [
    {
      id: formatId("STF", 1),
      name: "Nidhi Parmar",
      role: "Receptionist",
      phone: maskIndianPhone(11),
      email: "nidhi.reception@aasthaclinic.demo",
      shift: "Full Day",
      status: "Active",
      joinedDate: addDaysISO(now, -420),
    },
    {
      id: formatId("STF", 2),
      name: "Rohan Vaghela",
      role: "Dispenser",
      phone: maskIndianPhone(12),
      email: "rohan.pharmacy@aasthaclinic.demo",
      shift: "Morning",
      status: "Active",
      joinedDate: addDaysISO(now, -280),
    },
    {
      id: formatId("STF", 3),
      name: "Komal Gohil",
      role: "Clinic Assistant",
      phone: maskIndianPhone(13),
      email: "komal.assist@aasthaclinic.demo",
      shift: "Evening",
      status: "Active",
      joinedDate: addDaysISO(now, -165),
    },
  ];

  // 50 Patients (AC-00001 .. AC-00050) distributed across the past 12 months
  const patients: Patient[] = GUJARATI_PATIENTS.map((entry, idx) => {
    const seq = idx + 1;
    const createdOffset = -Math.round((49 - idx) * 6.8 + (idx % 4) * 2);
    const lastVisitOffset = idx < 10 ? 0 : -(idx % 28);
    return {
      id: formatId("AC", seq),
      name: entry.name,
      age: entry.age,
      gender: entry.gender,
      phone: maskIndianPhone(seq + 20),
      email:
        idx % 3 === 0
          ? `${entry.name.toLowerCase().replace(/\s+/g, ".")}@demo.in`
          : undefined,
      area: entry.area,
      city: entry.city,
      bloodGroup: BLOOD_GROUPS[idx % BLOOD_GROUPS.length],
      allergies: ALLERGIES[idx % ALLERGIES.length],
      totalVisits: 1 + (idx % 9),
      lastVisit: addDaysISO(now, lastVisitOffset),
      createdAt: addDaysISO(now, createdOffset),
      status: idx === 44 || idx === 48 ? "Inactive" : "Active",
    };
  });

  // 5 Suppliers
  const supplierSeeds = [
    { name: "Saurashtra Homoeo Distributors", contact: "Mahesh Shah", city: "Rajkot", terms: "Net 15" },
    { name: "Gujarat Remedies Pharma", contact: "Bipin Desai", city: "Ahmedabad", terms: "Net 30" },
    { name: "Western Homoeo Agencies", contact: "Dilip Mehta", city: "Mumbai", terms: "Net 30" },
    { name: "Surat Botanical Supply", contact: "Alpesh Patel", city: "Surat", terms: "Advance / UPI" },
    { name: "Hahnemann Care Exports", contact: "Rakesh Joshi", city: "Vadodara", terms: "Net 15" },
  ];
  const suppliers: Supplier[] = supplierSeeds.map((s, idx) => ({
    id: formatId("SUP", idx + 1),
    name: s.name,
    contactPerson: s.contact,
    phone: maskIndianPhone(60 + idx),
    email: `orders@${s.name.toLowerCase().replace(/[^a-z]+/g, "")}.demo`,
    city: s.city,
    paymentTerms: s.terms,
    status: idx === 4 ? "Inactive" : "Active",
  }));

  // 30 Medicines (MED-00001 .. MED-00030)
  const medicines: Medicine[] = REMEDIES.map((rem, idx) => {
    const seq = idx + 1;
    // Ensure realistic mix: 4 low stock, 2 out of stock, 24 healthy stock
    const quantity =
      idx === 13 || idx === 22
        ? 0
        : idx === 0 || idx === 7 || idx === 19 || idx === 26
          ? 3 + (idx % 3)
          : 18 + ((idx * 7) % 45);
    const reorderLevel = 8;
    const status: Medicine["status"] =
      quantity === 0 ? "Out of Stock" : quantity <= reorderLevel ? "Low Stock" : "In Stock";

    return {
      id: formatId("MED", seq),
      name: rem.name,
      potency: rem.potency,
      form: rem.form,
      packSize: rem.packSize,
      batchNo: `B26${String(104 + seq * 3)}`,
      supplierId: suppliers[idx % suppliers.length].id,
      quantity,
      reorderLevel,
      unitPrice: rem.price,
      expiryDate: addDaysISO(now, 140 + idx * 18),
      status,
    };
  });

  // 35 Appointments (10 today, 15 historical, 10 upcoming)
  const morningTimes = ["09:30", "10:00", "10:30", "11:00", "11:30", "12:00"];
  const eveningTimes = ["17:15", "17:45", "18:15", "18:45", "19:15", "19:45"];
  const allTimes = [...morningTimes, ...eveningTimes];
  const types: AppointmentType[] = [
    "New Consultation",
    "Follow-up",
    "Acute Review",
    "Follow-up",
  ];

  const appointments: Appointment[] = [];
  for (let i = 0; i < 35; i++) {
    const seq = i + 1;
    const patient = patients[i % patients.length];
    let dayOffset = 0;
    let status: AppointmentStatus = "Scheduled";
    let time = allTimes[i % allTimes.length];

    if (i < 10) {
      // Today's 10 appointments
      dayOffset = 0;
      time = allTimes[i % allTimes.length];
      if (i < 3) status = "Completed";
      else if (i === 3) status = "In Consultation";
      else if (i < 6) status = "Checked In";
      else if (i < 8) status = "Confirmed";
      else status = "Scheduled";
    } else if (i < 25) {
      // Historical 15 appointments
      dayOffset = -(i - 9);
      status = i === 18 ? "Cancelled" : i === 22 ? "No Show" : "Completed";
    } else {
      // Upcoming 10 appointments
      dayOffset = i - 24;
      status = i % 2 === 0 ? "Confirmed" : "Scheduled";
    }

    const type = types[i % types.length];
    appointments.push({
      id: formatId("APT", seq),
      patientId: patient.id,
      patientName: patient.name,
      doctorName: doctor.name,
      date: addDaysISO(now, dayOffset),
      time,
      durationMins: type === "New Consultation" ? 30 : 15,
      type,
      status,
      reason: COMPLAINTS[i % COMPLAINTS.length].complaint,
      fee: type === "New Consultation" ? 500 : 300,
      createdAt: addDaysISO(now, Math.min(dayOffset - 1, -1)),
    });
  }

  // 10 Queue tokens linked to today's appointments
  const queueTokens: QueueToken[] = appointments.slice(0, 10).map((appt, idx) => {
    const status: QueueToken["status"] =
      idx < 3
        ? "Completed"
        : idx === 3
          ? "In Consultation"
          : idx === 8
            ? "Skipped"
            : "Waiting";
    return {
      id: formatId("Q", idx + 1, 3),
      tokenNumber: idx + 1,
      patientId: appt.patientId,
      patientName: appt.patientName,
      appointmentId: appt.id,
      checkedInAt: appt.time,
      session: idx < 6 ? "Morning" : "Evening",
      priority:
        idx === 4 ? "Urgent" : appt.type === "Follow-up" ? "Follow-up" : "Normal",
      status,
    };
  });

  // 20 Case Papers (CASE-00001 .. CASE-00020)
  const casePapers: CasePaper[] = Array.from({ length: 20 }, (_, idx) => {
    const seq = idx + 1;
    const appt = appointments[idx];
    const template = COMPLAINTS[idx % COMPLAINTS.length];
    return {
      id: formatId("CASE", seq),
      patientId: appt.patientId,
      patientName: appt.patientName,
      appointmentId: appt.id,
      date: appt.date,
      chiefComplaint: template.complaint,
      duration: template.duration,
      observations: "Patient cooperative; appetite and sleep history reviewed during consultation.",
      diagnosis: template.diagnosis,
      remedyPlan: template.remedy,
      status: idx < 3 ? "Open" : idx < 15 ? "Under Treatment" : "Closed",
    };
  });

  // 15 Prescriptions (RX-00001 .. RX-00015) linked to real CasePapers + Medicines
  const prescriptions: Prescription[] = Array.from({ length: 15 }, (_, idx) => {
    const seq = idx + 1;
    const casePaper = casePapers[idx];
    const medA = medicines[idx % medicines.length];
    const medB = medicines[(idx + 7) % medicines.length];
    return {
      id: formatId("RX", seq),
      caseId: casePaper.id,
      patientId: casePaper.patientId,
      patientName: casePaper.patientName,
      date: casePaper.date,
      items: [
        {
          medicineId: medA.id,
          medicineName: medA.name,
          potency: medA.potency,
          dosage: "4 pills twice daily before meals",
          durationDays: 14,
        },
        {
          medicineId: medB.id,
          medicineName: medB.name,
          potency: medB.potency,
          dosage: "1 dose at bedtime",
          durationDays: 7,
        },
      ],
      instructions: "Avoid strong coffee or raw mint 20 minutes before and after dosage.",
      nextReviewDate: addDaysISO(now, idx < 5 ? 7 : 14),
      status: idx < 5 ? "Active" : idx < 11 ? "Dispensed" : "Completed",
    };
  });

  // 18 Follow-ups (FU-00001 .. FU-00018)
  const followUps: FollowUp[] = Array.from({ length: 18 }, (_, idx) => {
    const seq = idx + 1;
    const casePaper = casePapers[idx];
    let offset = 0;
    let status: FollowUpStatus = "Due Today";
    if (idx < 3) {
      offset = -(idx + 2);
      status = "Overdue";
    } else if (idx < 7) {
      offset = 0;
      status = "Due Today";
    } else if (idx < 14) {
      offset = idx - 5;
      status = "Upcoming";
    } else {
      offset = -(idx - 8);
      status = "Completed";
    }
    return {
      id: formatId("FU", seq),
      patientId: casePaper.patientId,
      patientName: casePaper.patientName,
      caseId: casePaper.id,
      dueDate: addDaysISO(now, offset),
      purpose: `Review progress for ${casePaper.diagnosis.toLowerCase()}`,
      status,
      notes: status === "Completed" ? "Symptoms improved by patient feedback." : undefined,
    };
  });

  // 25 Invoices + 22 Payments — mathematically consistent!
  const methods: PaymentMethod[] = ["UPI", "Cash", "Card", "Bank Transfer"];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  let paymentSeq = 1;

  for (let i = 0; i < 25; i++) {
    const seq = i + 1;
    const appt = appointments[i];
    const med = medicines[i % medicines.length];
    const medQty = 1 + (i % 2);
    const lineItems: InvoiceLineItem[] = [
      {
        description: `${appt.type} — ${doctor.name}`,
        quantity: 1,
        unitPrice: appt.fee,
        amount: appt.fee,
      },
      {
        description: `${med.name} ${med.potency} (${med.packSize})`,
        quantity: medQty,
        unitPrice: med.unitPrice,
        amount: med.unitPrice * medQty,
      },
    ];
    const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const discount = i % 5 === 0 ? 50 : 0;
    const totalAmount = subtotal - discount;
    const invoiceDate = appt.date;
    const dueDate = i >= 22 ? addDaysISO(now, -5) : addDaysISO(now, 7);
    const invoiceId = formatId("INV", seq);

    // First 17 invoices fully paid, next 5 partially paid (17+5 = 22 payments), last 3 unpaid
    let paidAmount = 0;
    if (i < 17) {
      paidAmount = totalAmount;
      payments.push({
        id: formatId("PAY", paymentSeq++),
        invoiceId,
        patientId: appt.patientId,
        patientName: appt.patientName,
        date: invoiceDate,
        amount: totalAmount,
        method: methods[i % methods.length],
        reference: `${methods[i % methods.length].slice(0, 3).toUpperCase()}-26${1040 + i}`,
        status: "Success",
      });
    } else if (i < 22) {
      const partial = Math.round(totalAmount * 0.5);
      paidAmount = partial;
      payments.push({
        id: formatId("PAY", paymentSeq++),
        invoiceId,
        patientId: appt.patientId,
        patientName: appt.patientName,
        date: invoiceDate,
        amount: partial,
        method: methods[i % methods.length],
        reference: `${methods[i % methods.length].slice(0, 3).toUpperCase()}-26${1040 + i}`,
        status: "Success",
      });
    }

    const balanceDue = Math.max(0, totalAmount - paidAmount);
    const status: Invoice["status"] =
      balanceDue === 0
        ? "Paid"
        : paidAmount > 0
          ? "Partial"
          : dueDate < today
            ? "Overdue"
            : "Pending";

    invoices.push({
      id: invoiceId,
      patientId: appt.patientId,
      patientName: appt.patientName,
      appointmentId: appt.id,
      date: invoiceDate,
      dueDate,
      lineItems,
      subtotal,
      discount,
      totalAmount,
      paidAmount,
      balanceDue,
      status,
    });
  }

  // 12 Expenses
  const expenseSeeds: ReadonlyArray<{
    title: string;
    category: ExpenseCategory;
    vendor: string;
    amount: number;
    offset: number;
    status: Expense["status"];
  }> = [
    { title: "Monthly clinic rent", category: "Clinic Rent", vendor: "Backbone Commercial Trust", amount: 28000, offset: -25, status: "Paid" },
    { title: "Electricity bill (PGVCL)", category: "Utilities", vendor: "PGVCL Rajkot", amount: 4250, offset: -18, status: "Paid" },
    { title: "Homeopathic dilutions restock", category: "Medicine Stock", vendor: "Saurashtra Homoeo Distributors", amount: 12400, offset: -14, status: "Paid" },
    { title: "Receptionist monthly salary", category: "Staff Salary", vendor: "Nidhi Parmar", amount: 18500, offset: -12, status: "Paid" },
    { title: "Dispenser monthly salary", category: "Staff Salary", vendor: "Rohan Vaghela", amount: 16000, offset: -12, status: "Paid" },
    { title: "Clinic assistant salary", category: "Staff Salary", vendor: "Komal Gohil", amount: 13500, offset: -12, status: "Paid" },
    { title: "Globules & glass vials pack", category: "Supplies", vendor: "Gujarat Remedies Pharma", amount: 3650, offset: -9, status: "Paid" },
    { title: "Broadband & phone line", category: "Utilities", vendor: "Airtel Business", amount: 1499, offset: -7, status: "Paid" },
    { title: "AC servicing & filter cleaning", category: "Maintenance", vendor: "Shree Cool Care", amount: 1800, offset: -5, status: "Paid" },
    { title: "Printed prescription pads", category: "Supplies", vendor: "Rajkot Print House", amount: 2400, offset: -3, status: "Paid" },
    { title: "Clinic software backup plan", category: "Software", vendor: "CloudVault India", amount: 1200, offset: -1, status: "Pending" },
    { title: "Mother tinctures reorder", category: "Medicine Stock", vendor: "Western Homoeo Agencies", amount: 6850, offset: 0, status: "Pending" },
  ];

  const expenses: Expense[] = expenseSeeds.map((exp, idx) => ({
    id: formatId("EXP", idx + 1),
    title: exp.title,
    category: exp.category,
    vendor: exp.vendor,
    date: addDaysISO(now, exp.offset),
    amount: exp.amount,
    method: methods[idx % methods.length],
    status: exp.status,
  }));

  // 10 Notifications
  const makeIsoAgo = (minsAgo: number) =>
    new Date(now.getTime() - minsAgo * 60_000).toISOString();

  const notifications: ClinicNotification[] = [
    {
      id: formatId("NOTIF", 1),
      title: "Patient checked in",
      description: `${patients[4].name} (${patients[4].id}) joined the waiting queue.`,
      createdAt: makeIsoAgo(4),
      category: "queue",
      unread: true,
      href: "/admin/queue",
    },
    {
      id: formatId("NOTIF", 2),
      title: "Upcoming consultation",
      description: `${appointments[5].id} for ${appointments[5].patientName} is scheduled today.`,
      createdAt: makeIsoAgo(19),
      category: "appointment",
      unread: true,
      href: "/admin/appointments",
    },
    {
      id: formatId("NOTIF", 3),
      title: "Out of stock alert",
      description: `${medicines[13].name} ${medicines[13].potency} requires immediate restocking.`,
      createdAt: makeIsoAgo(48),
      category: "pharmacy",
      unread: true,
      href: "/admin/inventory",
    },
    {
      id: formatId("NOTIF", 4),
      title: "Low stock reminder",
      description: `${medicines[0].name} ${medicines[0].potency} has ${medicines[0].quantity} units left.`,
      createdAt: makeIsoAgo(95),
      category: "pharmacy",
      unread: true,
      href: "/admin/inventory",
    },
    {
      id: formatId("NOTIF", 5),
      title: "Follow-ups due today",
      description: "4 patients are due for constitutional review visits today.",
      createdAt: makeIsoAgo(180),
      category: "followup",
      unread: false,
      href: "/admin/follow-ups",
    },
    {
      id: formatId("NOTIF", 6),
      title: "Invoice settled via UPI",
      description: `${invoices[0].id} for ${invoices[0].patientName} is marked Paid.`,
      createdAt: makeIsoAgo(320),
      category: "billing",
      unread: false,
      href: "/admin/payments",
    },
    {
      id: formatId("NOTIF", 7),
      title: "Overdue balance reminder",
      description: `${invoices[22].id} for ${invoices[22].patientName} is past due date.`,
      createdAt: makeIsoAgo(1440),
      category: "billing",
      unread: false,
      href: "/admin/outstanding",
    },
    {
      id: formatId("NOTIF", 8),
      title: "Case paper updated",
      description: `${casePapers[2].id} logged for ${casePapers[2].patientName}.`,
      createdAt: makeIsoAgo(1720),
      category: "appointment",
      unread: false,
      href: "/admin/case-papers",
    },
    {
      id: formatId("NOTIF", 9),
      title: "Prescription dispensed",
      description: `${prescriptions[5].id} handed over by Rohan Vaghela.`,
      createdAt: makeIsoAgo(2880),
      category: "pharmacy",
      unread: false,
      href: "/admin/prescriptions",
    },
    {
      id: formatId("NOTIF", 10),
      title: "Demo clinic database ready",
      description: "Centralized local dataset initialized for Aastha Clinic.",
      createdAt: makeIsoAgo(4320),
      category: "system",
      unread: false,
      href: "/admin/settings",
    },
  ];

  // 20 Activity Logs
  const activityLogs: ActivityLog[] = [
    { id: formatId("LOG", 1), actor: doctor.name, action: "Signed in", entityType: "Session", entityId: "SESSION", details: "Accessed admin portal in demo mode", createdAt: makeIsoAgo(6) },
    { id: formatId("LOG", 2), actor: staff[0].name, action: "Checked in patient", entityType: "Queue", entityId: queueTokens[4].id, details: `${queueTokens[4].patientName} assigned Token #5`, createdAt: makeIsoAgo(12) },
    { id: formatId("LOG", 3), actor: doctor.name, action: "Created prescription", entityType: "Prescription", entityId: prescriptions[0].id, details: `Issued for ${prescriptions[0].patientName}`, createdAt: makeIsoAgo(35) },
    { id: formatId("LOG", 4), actor: doctor.name, action: "Updated case paper", entityType: "Case Paper", entityId: casePapers[1].id, details: `Updated notes for ${casePapers[1].patientName}`, createdAt: makeIsoAgo(54) },
    { id: formatId("LOG", 5), actor: staff[1].name, action: "Dispensed remedy", entityType: "Inventory", entityId: medicines[0].id, details: `Stock reduced for ${medicines[0].name}`, createdAt: makeIsoAgo(82) },
    { id: formatId("LOG", 6), actor: staff[0].name, action: "Recorded payment", entityType: "Payment", entityId: payments[0].id, details: `Received ₹${payments[0].amount} via ${payments[0].method}`, createdAt: makeIsoAgo(120) },
    { id: formatId("LOG", 7), actor: staff[0].name, action: "Scheduled appointment", entityType: "Appointment", entityId: appointments[7].id, details: `Booked for ${appointments[7].patientName}`, createdAt: makeIsoAgo(165) },
    { id: formatId("LOG", 8), actor: doctor.name, action: "Completed consultation", entityType: "Appointment", entityId: appointments[0].id, details: `Finished visit with ${appointments[0].patientName}`, createdAt: makeIsoAgo(210) },
    { id: formatId("LOG", 9), actor: staff[2].name, action: "Registered patient", entityType: "Patient", entityId: patients[49].id, details: `Added ${patients[49].name} (${patients[49].area})`, createdAt: makeIsoAgo(290) },
    { id: formatId("LOG", 10), actor: staff[0].name, action: "Generated invoice", entityType: "Invoice", entityId: invoices[1].id, details: `Billed ${invoices[1].patientName} ₹${invoices[1].totalAmount}`, createdAt: makeIsoAgo(360) },
    { id: formatId("LOG", 11), actor: staff[1].name, action: "Flagged low stock", entityType: "Medicine", entityId: medicines[7].id, details: `${medicines[7].name} below reorder level`, createdAt: makeIsoAgo(480) },
    { id: formatId("LOG", 12), actor: doctor.name, action: "Scheduled follow-up", entityType: "Follow-up", entityId: followUps[6].id, details: `Review set for ${followUps[6].patientName}`, createdAt: makeIsoAgo(640) },
    { id: formatId("LOG", 13), actor: staff[0].name, action: "Logged expense", entityType: "Expense", entityId: expenses[9].id, details: `${expenses[9].title} — ₹${expenses[9].amount}`, createdAt: makeIsoAgo(1100) },
    { id: formatId("LOG", 14), actor: doctor.name, action: "Closed case paper", entityType: "Case Paper", entityId: casePapers[16].id, details: `Marked resolved for ${casePapers[16].patientName}`, createdAt: makeIsoAgo(1440) },
    { id: formatId("LOG", 15), actor: staff[1].name, action: "Updated supplier contact", entityType: "Supplier", entityId: suppliers[0].id, details: `Verified terms with ${suppliers[0].name}`, createdAt: makeIsoAgo(1800) },
    { id: formatId("LOG", 16), actor: staff[0].name, action: "Cancelled appointment", entityType: "Appointment", entityId: appointments[18].id, details: `Reschedule requested by ${appointments[18].patientName}`, createdAt: makeIsoAgo(2160) },
    { id: formatId("LOG", 17), actor: staff[0].name, action: "Recorded partial payment", entityType: "Payment", entityId: payments[18].id, details: `Partial settlement for ${payments[18].invoiceId}`, createdAt: makeIsoAgo(2600) },
    { id: formatId("LOG", 18), actor: staff[2].name, action: "Updated patient profile", entityType: "Patient", entityId: patients[12].id, details: `Verified blood group & allergy note`, createdAt: makeIsoAgo(3100) },
    { id: formatId("LOG", 19), actor: doctor.name, action: "Reviewed monthly report", entityType: "Report", entityId: "RPT-DEC26", details: "Checked consultation and pharmacy totals", createdAt: makeIsoAgo(3800) },
    { id: formatId("LOG", 20), actor: doctor.name, action: "Initialized portal", entityType: "System", entityId: "SEED-V1", details: "Seeded realistic Aastha Clinic demo dataset", createdAt: makeIsoAgo(4320) },
  ];

  // Merge deterministic 12-month historical analytics records (IDs 101+)
  const historical = buildHistoricalAnalyticsRecords(
    patients,
    medicines,
    doctor.name,
    now,
  );

  // Build deterministic EMR vitals, lab reports/documents, and internal doctor notes
  const emr = buildInitialEmrRecords(patients, doctor.name, staff[2].name, now, casePapers);

  return {
    version: CLINIC_STORE_VERSION,
    seededAt: now.toISOString(),
    doctor,
    staff,
    patients,
    appointments: [...appointments, ...historical.appointments],
    queueTokens,
    casePapers,
    prescriptions,
    followUps,
    invoices: [...invoices, ...historical.invoices],
    payments: [...payments, ...historical.payments],
    medicines,
    suppliers,
    expenses,
    notifications,
    activityLogs,
    vitals: emr.vitals,
    documents: emr.documents,
    patientNotes: emr.patientNotes,
  };
}

/**
 * Generates deterministic vitals, patient documents (lab reports & clinical files),
 * and internal doctor notes strictly scoped by patientId.
 */
export function buildInitialEmrRecords(
  patients: Patient[],
  doctorName: string,
  assistantName: string,
  now = new Date(),
  casePapers: CasePaper[] = [],
): {
  vitals: VitalRecord[];
  documents: PatientDocument[];
  patientNotes: DoctorNote[];
} {
  const vitals: VitalRecord[] = [];
  const documents: PatientDocument[] = [];
  const patientNotes: DoctorNote[] = [];

  let vitSeq = 1;
  let docSeq = 1;
  let noteSeq = 1;

  const isoDaysAgo = (days: number) => addDaysISO(now, -days);
  const tsDaysAgo = (days: number, hours = 10, mins = 15) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hours, mins, 0, 0);
    return d.toISOString();
  };

  // Seed multi-point vitals history for first 18 patients (so trend charts are rich)
  const sampleCount = Math.min(patients.length, 18);
  for (let i = 0; i < sampleCount; i++) {
    const p = patients[i];
    const baseWeight = 52 + ((i * 7) % 34);
    const heightCm = 152 + ((i * 5) % 28);
    const readings = i < 8 ? 4 : 2;

    for (let r = 0; r < readings; r++) {
      const daysBack = (readings - 1 - r) * 28 + (i % 5);
      const weightKg = Math.round((baseWeight + (r - 1) * 0.6) * 10) / 10;
      const hm = heightCm / 100;
      const bmi = Math.round((weightKg / (hm * hm)) * 10) / 10;
      const sys = 114 + ((i * 3) % 20) + (r % 2 === 0 ? 2 : -1);
      const dia = 74 + ((i * 2) % 12) + (r % 2 === 0 ? 1 : 0);
      vitals.push({
        id: formatId("VIT", vitSeq++),
        patientId: p.id,
        date: isoDaysAgo(daysBack),
        time: r % 2 === 0 ? "10:15" : "18:05",
        bpSystolic: sys,
        bpDiastolic: dia,
        pulse: 68 + ((i + r * 3) % 18),
        temperatureF: Math.round((98.1 + ((i + r) % 4) * 0.2) * 10) / 10,
        weightKg,
        heightCm,
        bmi,
        spo2: 97 + ((i + r) % 3),
        bloodSugar: 92 + ((i * 6 + r * 4) % 38),
        bloodSugarType: r % 2 === 0 ? "Fasting" : "PP",
        recordedBy: r % 2 === 0 ? assistantName : doctorName,
        notes:
          r === readings - 1
            ? "Routine clinic check prior to consultation."
            : undefined,
      });
    }
  }

  // Seed patient-specific Lab Reports & Medical Documents for first 14 patients
  const docTemplates: Array<{
    name: string;
    fileName: string;
    category: PatientDocument["category"];
    fileType: string;
    sizeLabel: string;
    sizeBytes: number;
    mimeType: string;
    labName?: string;
    doctorRemarks?: string;
    notes: string;
    testResults?: PatientDocument["testResults"];
    prevTestResults?: PatientDocument["testResults"];
  }> = [
    {
      name: "Complete Blood Count (CBC)",
      fileName: "cbc_report_shree_pathology.pdf",
      category: "Blood Reports",
      fileType: "PDF",
      sizeLabel: "340 KB",
      sizeBytes: 348160,
      mimeType: "application/pdf",
      labName: "Shree Pathology Lab, Rajkot",
      doctorRemarks: "Reviewed during follow-up consultation; compare with prior reading.",
      notes: "Hemoglobin and differential count from Shree Pathology, Rajkot.",
      testResults: [
        { id: "TR-CBC-1", testName: "Hemoglobin", value: 13.4, unit: "g/dL", referenceRange: "12.0 - 15.5" },
        { id: "TR-CBC-2", testName: "WBC Count", value: 6800, unit: "cells/mcL", referenceRange: "4000 - 11000" },
        { id: "TR-CBC-3", testName: "Platelet Count", value: 2.65, unit: "lakh/mcL", referenceRange: "1.5 - 4.5" },
      ],
      prevTestResults: [
        { id: "TR-CBCP-1", testName: "Hemoglobin", value: 12.6, unit: "g/dL", referenceRange: "12.0 - 15.5" },
        { id: "TR-CBCP-2", testName: "WBC Count", value: 7450, unit: "cells/mcL", referenceRange: "4000 - 11000" },
        { id: "TR-CBCP-3", testName: "Platelet Count", value: 2.4, unit: "lakh/mcL", referenceRange: "1.5 - 4.5" },
      ],
    },
    {
      name: "Thyroid Profile (T3, T4, TSH)",
      fileName: "thyroid_profile_metropolis.pdf",
      category: "Blood Reports",
      fileType: "PDF",
      sizeLabel: "412 KB",
      sizeBytes: 421888,
      mimeType: "application/pdf",
      labName: "Saurashtra Diagnostics, Kalawad Rd",
      doctorRemarks: "Morning fasting sample documented for ongoing review.",
      notes: "Morning fasting sample submitted by patient.",
      testResults: [
        { id: "TR-THY-1", testName: "TSH", value: 3.1, unit: "uIU/mL", referenceRange: "0.4 - 4.2" },
        { id: "TR-THY-2", testName: "Total T4", value: 8.1, unit: "ug/dL", referenceRange: "5.1 - 14.1" },
      ],
      prevTestResults: [
        { id: "TR-THYP-1", testName: "TSH", value: 4.3, unit: "uIU/mL", referenceRange: "0.4 - 4.2" },
        { id: "TR-THYP-2", testName: "Total T4", value: 7.4, unit: "ug/dL", referenceRange: "5.1 - 14.1" },
      ],
    },
    {
      name: "HbA1c & Fasting Blood Sugar",
      fileName: "hba1c_fbs_report.pdf",
      category: "Pathology Reports",
      fileType: "PDF",
      sizeLabel: "298 KB",
      sizeBytes: 305152,
      mimeType: "application/pdf",
      labName: "Aastha Reference Lab, Rajkot",
      doctorRemarks: "Quarterly tracking sheet attached to case record.",
      notes: "Quarterly glycemic tracking report.",
      testResults: [
        { id: "TR-HBA-1", testName: "HbA1c", value: 6.1, unit: "%", referenceRange: "4.0 - 5.6" },
        { id: "TR-HBA-2", testName: "Fasting Blood Sugar", value: 108, unit: "mg/dL", referenceRange: "70 - 100" },
      ],
      prevTestResults: [
        { id: "TR-HBAP-1", testName: "HbA1c", value: 6.5, unit: "%", referenceRange: "4.0 - 5.6" },
        { id: "TR-HBAP-2", testName: "Fasting Blood Sugar", value: 121, unit: "mg/dL", referenceRange: "70 - 100" },
      ],
    },
    {
      name: "Chest X-Ray PA View",
      fileName: "chest_xray_pa_view.jpg",
      category: "X-Ray",
      fileType: "JPG",
      sizeLabel: "1.2 MB",
      sizeBytes: 1258291,
      mimeType: "image/jpeg",
      labName: "Apex Digital Radiology, Rajkot",
      doctorRemarks: "Radiology film archived for baseline comparison.",
      notes: "External radiology film digitized at reception.",
    },
    {
      name: "Abdominal Sonography (USG)",
      fileName: "abdomen_usg_report.pdf",
      category: "Sonography",
      fileType: "PDF",
      sizeLabel: "540 KB",
      sizeBytes: 552960,
      mimeType: "application/pdf",
      labName: "Sterling Imaging Centre, Rajkot",
      doctorRemarks: "Full study report retained with patient file.",
      notes: "Ultrasound report submitted during follow-up visit.",
    },
    {
      name: "Routine Urine Examination",
      fileName: "urine_routine_report.pdf",
      category: "Urine Reports",
      fileType: "PDF",
      sizeLabel: "225 KB",
      sizeBytes: 230400,
      mimeType: "application/pdf",
      labName: "Shree Pathology Lab, Rajkot",
      notes: "Mid-stream sample submitted at morning desk.",
    },
    {
      name: "12-Lead Resting ECG",
      fileName: "ecg_strip_scan.png",
      category: "ECG",
      fileType: "PNG",
      sizeLabel: "820 KB",
      sizeBytes: 839680,
      mimeType: "image/png",
      labName: "Rajkot Heart Care Centre",
      notes: "External ECG printout scanned for doctor reference.",
    },
    {
      name: "Previous Clinic Prescription",
      fileName: "prev_prescription_scan.jpg",
      category: "Previous Prescriptions",
      fileType: "JPG",
      sizeLabel: "610 KB",
      sizeBytes: 624640,
      mimeType: "image/jpeg",
      notes: "Scanned copy brought during initial consultation.",
    },
    {
      name: "Hospital Discharge Summary",
      fileName: "discharge_summary_2025.pdf",
      category: "Discharge Summary",
      fileType: "PDF",
      sizeLabel: "780 KB",
      sizeBytes: 798720,
      mimeType: "application/pdf",
      labName: "Wockhardt Hospital, Rajkot",
      notes: "External inpatient discharge summary provided by family.",
    },
    {
      name: "Medical Fitness Certificate",
      fileName: "fitness_certificate.pdf",
      category: "Medical Certificates",
      fileType: "PDF",
      sizeLabel: "185 KB",
      sizeBytes: 189440,
      mimeType: "application/pdf",
      notes: "Clinic-issued certificate archived for record.",
    },
    {
      name: "Specialist Referral Letter",
      fileName: "ent_referral_letter.pdf",
      category: "Referral Letters",
      fileType: "PDF",
      sizeLabel: "210 KB",
      sizeBytes: 215040,
      mimeType: "application/pdf",
      notes: "Copy of external ENT specialist referral note.",
    },
  ];

  const docPatients = Math.min(patients.length, 14);
  for (let i = 0; i < docPatients; i++) {
    const p = patients[i];
    const patientCases = casePapers.filter((c) => c.patientId === p.id);
    const linkedCaseId = patientCases[0]?.id;
    const t1 = docTemplates[i % 3];
    const primaryDate = isoDaysAgo(10 + i * 3);

    documents.push({
      id: formatId("DOC", docSeq++),
      patientId: p.id,
      patientName: p.name,
      name: t1.name,
      fileName: t1.fileName,
      category: t1.category,
      date: primaryDate,
      uploadedAt: `${primaryDate}T10:30:00`,
      fileType: t1.fileType,
      sizeLabel: t1.sizeLabel,
      sizeBytes: t1.sizeBytes,
      mimeType: t1.mimeType,
      isSample: true,
      labName: t1.labName,
      relatedCaseId: linkedCaseId,
      doctorRemarks: t1.doctorRemarks,
      uploadedBy: assistantName,
      notes: t1.notes,
      testResults: t1.testResults,
    });

    // Give first 4 patients a second historical blood/pathology report with matching units for comparison charts
    if (i < 4 && t1.prevTestResults) {
      const prevDate = isoDaysAgo(74 + i * 7);
      documents.push({
        id: formatId("DOC", docSeq++),
        patientId: p.id,
        patientName: p.name,
        name: `${t1.name} (Prior)`,
        fileName: `prior_${t1.fileName}`,
        category: t1.category,
        date: prevDate,
        uploadedAt: `${prevDate}T09:15:00`,
        fileType: t1.fileType,
        sizeLabel: t1.sizeLabel,
        sizeBytes: t1.sizeBytes,
        mimeType: t1.mimeType,
        isSample: true,
        labName: t1.labName,
        relatedCaseId: patientCases[1]?.id ?? linkedCaseId,
        doctorRemarks: "Baseline reading submitted at earlier visit.",
        uploadedBy: assistantName,
        notes: "Earlier comparison report uploaded for longitudinal tracking.",
        testResults: t1.prevTestResults,
      });
    }

    if (i < 10) {
      const t2 = docTemplates[3 + (i % (docTemplates.length - 3))];
      const secDate = isoDaysAgo(32 + i * 5);
      documents.push({
        id: formatId("DOC", docSeq++),
        patientId: p.id,
        patientName: p.name,
        name: t2.name,
        fileName: t2.fileName,
        category: t2.category,
        date: secDate,
        uploadedAt: `${secDate}T14:20:00`,
        fileType: t2.fileType,
        sizeLabel: t2.sizeLabel,
        sizeBytes: t2.sizeBytes,
        mimeType: t2.mimeType,
        isSample: true,
        labName: t2.labName,
        relatedCaseId: linkedCaseId,
        doctorRemarks: t2.doctorRemarks,
        uploadedBy: i % 2 === 0 ? assistantName : doctorName,
        notes: t2.notes,
      });
    }
  }

  // Seed timestamped internal doctor notes for first 12 patients
  const noteTemplates: Array<{ category: DoctorNote["category"]; content: string }> = [
    {
      category: "Clinical",
      content: "Patient prefers evening consultation slots after 6:00 PM due to work schedule.",
    },
    {
      category: "Follow-up",
      content: "Remind reception to collect updated blood report at the next monthly review visit.",
    },
    {
      category: "Administrative",
      content: "Requested printed receipt copies for reimbursement at each billing cycle.",
    },
    {
      category: "Personal",
      content: "Family members also attend the clinic; coordinate review dates together when requested.",
    },
  ];

  const notePatients = Math.min(patients.length, 12);
  for (let i = 0; i < notePatients; i++) {
    const p = patients[i];
    const n1 = noteTemplates[i % noteTemplates.length];
    patientNotes.push({
      id: formatId("NOTE", noteSeq++),
      patientId: p.id,
      category: n1.category,
      content: n1.content,
      author: doctorName,
      createdAt: tsDaysAgo(6 + i * 2, 11, 20),
    });

    if (i < 5) {
      const n2 = noteTemplates[(i + 1) % noteTemplates.length];
      patientNotes.push({
        id: formatId("NOTE", noteSeq++),
        patientId: p.id,
        category: n2.category,
        content: n2.content,
        author: doctorName,
        createdAt: tsDaysAgo(24 + i * 3, 17, 40),
      });
    }
  }

  return { vitals, documents, patientNotes };
}

/**
 * Generates realistic, deterministic historical appointments, invoices, and payments
 * spanning the last 12 months so analytics charts display genuine trends without
 * disturbing any primary seed record IDs (00001..00050).
 */
export function buildHistoricalAnalyticsRecords(
  patients: Patient[],
  medicines: Medicine[],
  doctorName: string,
  now = new Date(),
): {
  appointments: Appointment[];
  invoices: Invoice[];
  payments: Payment[];
} {
  const appointments: Appointment[] = [];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const methods: PaymentMethod[] = ["UPI", "Cash", "Card", "Bank Transfer"];
  const types: AppointmentType[] = [
    "Follow-up",
    "New Consultation",
    "Acute Review",
    "Follow-up",
  ];
  const slots = ["10:00", "10:45", "11:30", "17:30", "18:15", "19:00"];

  let seq = 101;
  // 12 historical months, 8 records each = 96 rich records spanning ~360 days
  for (let monthsAgo = 1; monthsAgo <= 12; monthsAgo++) {
    const seasonalLoad = monthsAgo <= 3 ? 9 : monthsAgo <= 6 ? 8 : 7;
    for (let j = 0; j < seasonalLoad; j++) {
      const dayOffset = -(monthsAgo * 28 + j * 3 - 5);
      const dateISO = addDaysISO(now, dayOffset);
      const patient = patients[(monthsAgo * 7 + j * 5) % patients.length];
      const med = medicines[(monthsAgo * 3 + j * 2) % medicines.length];
      const type = types[(monthsAgo + j) % types.length];
      const fee = type === "New Consultation" ? 500 : 300;
      const isCancelled = j === seasonalLoad - 1 && monthsAgo % 3 === 0;
      const isNoShow = j === seasonalLoad - 2 && monthsAgo % 4 === 0;
      const status: AppointmentStatus = isCancelled
        ? "Cancelled"
        : isNoShow
          ? "No Show"
          : "Completed";

      const apptId = formatId("APT", seq);
      appointments.push({
        id: apptId,
        patientId: patient.id,
        patientName: patient.name,
        doctorName,
        date: dateISO,
        time: slots[j % slots.length],
        durationMins: type === "New Consultation" ? 30 : 15,
        type,
        status,
        reason: COMPLAINTS[(monthsAgo + j) % COMPLAINTS.length].complaint,
        fee,
        createdAt: addDaysISO(now, dayOffset - 2),
      });

      if (status === "Completed") {
        const medQty = 1 + ((monthsAgo + j) % 2);
        const lineItems: InvoiceLineItem[] = [
          {
            description: `${type} — ${doctorName}`,
            quantity: 1,
            unitPrice: fee,
            amount: fee,
          },
          {
            description: `${med.name} ${med.potency} (${med.packSize})`,
            quantity: medQty,
            unitPrice: med.unitPrice,
            amount: med.unitPrice * medQty,
          },
        ];
        const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
        const discount = j % 4 === 0 ? 50 : 0;
        const totalAmount = subtotal - discount;
        const invId = formatId("INV", seq);
        const isRefunded = monthsAgo === 2 && j === 1;
        const method = methods[(monthsAgo * 2 + j) % methods.length];

        payments.push({
          id: formatId("PAY", seq),
          invoiceId: invId,
          patientId: patient.id,
          patientName: patient.name,
          date: dateISO,
          amount: totalAmount,
          method,
          reference: `${method.slice(0, 3).toUpperCase()}-H${seq}`,
          status: isRefunded ? "Refunded" : "Success",
        });

        const paidAmount = isRefunded ? 0 : totalAmount;
        const balanceDue = totalAmount - paidAmount;
        invoices.push({
          id: invId,
          patientId: patient.id,
          patientName: patient.name,
          appointmentId: apptId,
          date: dateISO,
          dueDate: addDaysISO(now, dayOffset + 7),
          lineItems,
          subtotal,
          discount,
          totalAmount,
          paidAmount,
          balanceDue,
          status: isRefunded ? "Pending" : "Paid",
        });
      }

      seq++;
    }
  }

  return { appointments, invoices, payments };
}
