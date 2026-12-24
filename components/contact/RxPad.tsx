"use client";
import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Check, Copy, RotateCcw } from "lucide-react";
import { editorial } from "@/app/fonts";
import { clinic } from "@/lib/clinic-data";
import { days, schedule, sessionLabel } from "@/lib/clinic-schedule";

type Request = {
  name: string;
  phone: string;
  day: number;
  session: number;
  note: string;
};

function message(r: Request) {
  const slot = schedule.weekly[r.day][r.session];
  return [
    "Hello Aastha Clinic, I would like to request an appointment.",
    "Name: " + r.name,
    "Phone: " + r.phone,
    `Preferred: ${days[r.day]}, ${slot.name} (${sessionLabel(slot)})`,
    r.note && "Concern: " + r.note,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Appointment request written on a prescription slip. Nothing is stored or
 *  sent from here: the patient sends the prepared message themselves. */
export default function RxPad() {
  const id = useId();
  const [req, setReq] = useState<Request>({
    name: "",
    phone: "",
    day: 0,
    session: 0,
    note: "",
  });
  const [torn, tear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const sessions = schedule.weekly[req.day];
  const set = <K extends keyof Request>(k: K, v: Request[K]) =>
    setReq((r) => ({ ...r, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (req.name.trim().length < 2) return setError("Please write your name.");
    if (req.phone.replace(/\D/g, "").length < 10)
      return setError("Please enter a 10-digit phone number.");
    setError("");
    tear(true);
  }
  async function copy() {
    await navigator.clipboard.writeText(message(req));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  const text = message(req);

  return (
    <div className="rx" data-torn={torn}>
      <form
        className="rx-slip"
        onSubmit={submit}
        aria-hidden={torn}
        inert={torn}
      >
        <header>
          <span className={editorial.className}>℞</span>
          <div>
            <strong>Appointment request</strong>
            <small>
              {clinic.doctor} · {clinic.degree}
            </small>
          </div>
        </header>
        <label>
          <span>Patient name</span>
          <input
            value={req.name}
            onChange={(e) => set("name", e.target.value)}
            autoComplete="name"
            placeholder="Your full name"
          />
        </label>
        <label>
          <span>Phone</span>
          <input
            value={req.phone}
            onChange={(e) => set("phone", e.target.value)}
            inputMode="tel"
            autoComplete="tel"
            placeholder="10-digit mobile number"
          />
        </label>
        <fieldset>
          <legend>Preferred day</legend>
          <div className="rx-days">
            {days.map((d, i) => (
              <button
                type="button"
                key={d}
                aria-pressed={req.day === i}
                onClick={() =>
                  setReq((r) => ({
                    ...r,
                    day: i,
                    session: Math.min(r.session, schedule.weekly[i].length - 1),
                  }))
                }
              >
                {d.slice(0, 3)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Session</legend>
          <div className="rx-sessions">
            {sessions.map((s, i) => (
              <button
                type="button"
                key={s.name}
                aria-pressed={req.session === i}
                onClick={() => set("session", i)}
              >
                {s.name}
                <small>{sessionLabel(s)}</small>
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          <span>Concern (optional)</span>
          <textarea
            rows={2}
            value={req.note}
            onChange={(e) => set("note", e.target.value)}
            placeholder="A few words about your visit"
          />
        </label>
        <p className="rx-error" role="alert" id={id}>
          {error}
        </p>
        <button className="rx-submit" aria-describedby={id}>
          Prepare request <ArrowRight />
        </button>
        <i className="rx-perforation" aria-hidden />
      </form>

      <div className="rx-ticket" aria-hidden={!torn} inert={!torn}>
        <Check className="rx-tick" />
        <h3 className={editorial.className}>Request ready</h3>
        <pre>{text}</pre>
        {clinic.whatsapp ? (
          <a
            className="rx-submit"
            href={`https://wa.me/${clinic.whatsapp}?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Send on WhatsApp <ArrowRight />
          </a>
        ) : (
          <button className="rx-submit" onClick={copy}>
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy message"}
          </button>
        )}
        <small>
          {clinic.whatsapp
            ? "Nothing is sent until you press send in WhatsApp."
            : "Demo · The clinic's WhatsApp number is awaiting confirmation. No appointment has been made."}
        </small>
        <button className="rx-again" onClick={() => tear(false)}>
          <RotateCcw /> Edit request
        </button>
      </div>
    </div>
  );
}
