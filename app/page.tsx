import { SitePreview } from "@/components/SitePreview";
import ClinicHours from "@/components/clinic-hours/ClinicHours";
import ContactSection from "@/components/contact/ContactSection";
import FaqSection from "@/components/faq/FaqSection";
import Footer from "@/components/footer/Footer";
import ReviewsSection from "@/components/reviews/ReviewsSection";
import WhyAastha from "@/components/why-aastha/WhyAastha";
import DoctorDesk from "@/components/doctor/DoctorDesk";
import Hero from "@/components/hero/Hero";
import ServicesSection from "@/components/services/ServicesSection";

export default function Home() {
  return (
    <SitePreview>
      <main className="relative">
        <Hero />
        <ServicesSection />
        <DoctorDesk />
        <WhyAastha />
        <ClinicHours />
        <ReviewsSection />
        <FaqSection />
        <ContactSection />
        <Footer />
      </main>
    </SitePreview>
  );
}
