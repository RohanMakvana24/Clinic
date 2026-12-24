import ClinicHours from "@/components/clinic-hours/ClinicHours";
import ContactSection from "@/components/contact/ContactSection";
import FaqSection from "@/components/faq/FaqSection";
import Footer from "@/components/footer/Footer";
import FirstVisit from "@/components/first-visit/FirstVisit";
import WhyAastha from "@/components/why-aastha/WhyAastha";
import DoctorDesk from "@/components/doctor/DoctorDesk";
import Hero from "@/components/hero/Hero";
import ServicesSection from "@/components/services/ServicesSection";

export default function Home() {
  return (
    <main className="relative">
      <Hero />
      <ServicesSection />
      <DoctorDesk />
      <WhyAastha />
      <ClinicHours />
      <FirstVisit />
      <FaqSection />
      <ContactSection />
      <Footer />
    </main>
  );
}
