"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, MapPin, MessageCircle, Phone } from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { clinic } from "@/lib/clinic-data";
import { availability } from "@/lib/clinic-schedule";
import { useISTTime } from "@/hooks/useISTTime";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import PulseMap from "./PulseMap";
import RxPad from "./RxPad";
import "./contact.css";

export default function ContactSection() {
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const now = useISTTime();
  const status = now ? availability(now) : null;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top 85%",
            once: true,
          },
        })
        .from(".contact-intro span", {
          yPercent: 105,
          opacity: 0,
          stagger: 0.09,
          duration: 0.8,
          ease: "power3.out",
        })
        .from(
          ".contact-lines > *, .rx",
          { opacity: 0, y: 18, stagger: 0.08, duration: 0.6 },
          0.4,
        );
    }, root);
    return () => ctx.revert();
  }, [reduced]);

  async function copyAddress() {
    await navigator.clipboard.writeText("Aastha Clinic, " + clinic.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section
      ref={root}
      id="contact"
      data-section
      className="contact"
      aria-labelledby="contact-title"
    >
      <div className="contact-layout">
        <div className="contact-intro">
          <p>
            <span>08 / Contact</span>
          </p>
          <h2 id="contact-title" className={editorial.className}>
            <b>
              <span>Find your way</span>
            </b>{" "}
            <b>
              <span>to care.</span>
            </b>
          </h2>
          <p>
            <span>
              Pick where you are coming from and follow the pulse to Aastha
              Clinic, then send your appointment request.
            </span>
          </p>
        </div>

        <PulseMap reduced={reduced} />

        <div className="contact-side">
          <div className="contact-lines">
            <p className="contact-status" data-open={!!status?.active}>
              <i aria-hidden />
              {status ? status.title + " · " + status.message : "—"}
            </p>
            <div className="contact-line">
              <MapPin />
              <address>{clinic.address}</address>
              <button onClick={copyAddress} aria-label="Copy address">
                {copied ? <Check /> : <Copy />}
              </button>
            </div>
            <div className="contact-buttons">
              {clinic.phone ? (
                <a href={"tel:+" + clinic.phone}>
                  <Phone /> Call clinic
                </a>
              ) : (
                <span aria-disabled>
                  <Phone /> Call · soon
                </span>
              )}
              {clinic.whatsapp ? (
                <a
                  href={"https://wa.me/" + clinic.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> WhatsApp
                </a>
              ) : (
                <span aria-disabled>
                  <MessageCircle /> WhatsApp · soon
                </span>
              )}
            </div>
          </div>
          <RxPad />
        </div>
      </div>
      <small className="contact-demo">
        Demo content · Contact details await clinic confirmation.
      </small>
    </section>
  );
}
