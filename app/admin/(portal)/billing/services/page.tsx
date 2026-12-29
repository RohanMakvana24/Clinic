import { ServiceChargesClient } from "@/components/admin/billing/ServiceChargesClient";

export const instant = false;

export default function BillingServicesPage() {
  return <ServiceChargesClient />;
}
