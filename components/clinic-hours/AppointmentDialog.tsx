import { useId, type RefObject } from "react";
import { clinic } from "@/lib/clinic-data";
import { schedule } from "@/lib/clinic-schedule";
import { X } from "lucide-react";

export function AppointmentDialog({
  modal,
}: {
  modal: RefObject<HTMLDialogElement | null>;
}) {
  const title = useId();
  return (
    <dialog
      ref={modal}
      aria-labelledby={title}
      className="m-auto w-[min(90vw,440px)] rounded-3xl bg-ivory p-8 text-charcoal backdrop:bg-black/30"
    >
      <button
        className="absolute right-5 top-5"
        aria-label="Close"
        onClick={() => modal.current?.close()}
      >
        <X />
      </button>
      <h2 id={title} className="mb-3 text-xl font-bold">
        Appointment demo
      </h2>
      <p>Online booking is not available yet. No appointment has been made.</p>
      {!schedule.scheduleVerified && (
        <p className="mt-4 font-semibold">
          Indicative hours · Confirm before visiting.
        </p>
      )}
      <p className="my-4">
        {clinic.weekdays}
        <br />
        {clinic.sunday}
      </p>
      <p>{clinic.address}</p>
    </dialog>
  );
}
