import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { MedicalBrandPanel } from "@/components/admin/MedicalBrandPanel";

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-svh w-full grid-cols-1 bg-white lg:grid-cols-[48%_52%]">
      <MedicalBrandPanel />

      <section
        aria-label="Sign in"
        className="flex min-h-svh flex-col items-center justify-center bg-white px-6 py-12 sm:px-10 lg:px-12"
      >
        <AdminLoginForm />
      </section>
    </main>
  );
}
