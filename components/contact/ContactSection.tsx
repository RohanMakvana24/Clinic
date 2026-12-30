"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { editorial } from "@/app/fonts";
import { useISTTime } from "@/hooks/useISTTime";
import {useSite} from "../SitePreview";
import { availability } from "@/lib/clinic-schedule";
import PulseMap from "./PulseMap";
import "./contact.css";

export default function ContactSection() {
  const {clinic,hours}=useSite();
  const now = useISTTime();
  const status = now ? availability(now,hours) : null;
  const [copied, setCopied] = useState(false);

  async function copyAddress() {
    const text = `Aastha Clinic, ${clinic.address}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section
      id="contact"
      data-section
      className="contact-editorial"
      aria-labelledby="contact-title"
    >
      <div className="contact-shell">
        <div className="contact-frame">
          <header className="contact-header">
            <div>
              <p className="contact-eyebrow">08 / Contact & Location</p>
              <h2
                id="contact-title"
                className={`contact-title ${editorial.className}`}
              >
                Find your way to <em>care.</em>
              </h2>
            </div>
            <p className="contact-lede">
              Located near Mayani Chowk on Chandreshnagar Main Road, Rajkot. Use
              the live map for directions or prepare your appointment slip in
              minutes.
            </p>
          </header>

          <div className="contact-grid">
            {/* ─── Left: Real Interactive Clinic Map ─── */}
            <PulseMap />

            {/* ─── Right: Clean Direct Details & Booking Studio Link ─── */}
            <aside className="contact-panel" aria-label="Clinic details and booking">
              <div className="contact-panel-top">
                <p className="contact-status" data-open={Boolean(status?.active)}>
                  <i aria-hidden />
                  <span>
                    {status
                      ? `${status.title} · ${status.message}`
                      : "Loading Rajkot clinic hours…"}
                  </span>
                </p>

                <div className="contact-detail-list">
                  <div className="contact-detail-row">
                    <MapPin aria-hidden />
                    <div className="contact-detail-body">
                      <span className="contact-detail-label">Address</span>
                      <address>{clinic.address}</address>
                    </div>
                    <button
                      type="button"
                      onClick={copyAddress}
                      aria-label={copied ? "Address copied" : "Copy clinic address"}
                      className="contact-copy-btn"
                    >
                      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                    </button>
                  </div>

                  <div className="contact-detail-row">
                    <Clock aria-hidden />
                    <div className="contact-detail-body">
                      <span className="contact-detail-label">Clinic Hours</span>
                      <p>{clinic.weekdays}</p>
                      <p>{clinic.sunday}</p>
                    </div>
                  </div>
                </div>

                <div className="contact-quick-row">
                  {clinic.phone ? (
                    <a href={`tel:+${clinic.phone}`} className="contact-quick-btn">
                      <Phone aria-hidden />
                      <span>Call clinic</span>
                    </a>
                  ) : (
                    <span className="contact-quick-btn" aria-disabled>
                      <Phone aria-hidden />
                      <span>Call · soon</span>
                    </span>
                  )}
                  {clinic.whatsapp ? (
                    <a
                      href={`https://wa.me/${clinic.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-quick-btn"
                    >
                      <MessageCircle aria-hidden />
                      <span>WhatsApp</span>
                    </a>
                  ) : (
                    <span className="contact-quick-btn" aria-disabled>
                      <MessageCircle aria-hidden />
                      <span>WhatsApp · soon</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Clean CTA card routing to dedicated /appointment studio */}
              <div className="contact-book-card">
                <div className="contact-book-head">
                  <Calendar aria-hidden />
                  <span>Ready to visit?</span>
                </div>
                <h3 className={editorial.className}>
                  Prepare your appointment request.
                </h3>
                <p>
                  Select your care concern, pick a morning or evening slot, and
                  generate a printable or copyable request slip for{" "}
                  {clinic.doctor}.
                </p>
                <Link href="/appointment" className="contact-book-cta">
                  <span>Open Appointment Studio</span>
                  <ArrowRight aria-hidden />
                </Link>
              </div>
            </aside>
          </div>

          <footer className="contact-footer">
            <p>
              {clinic.doctor} · {clinic.degree} · Rajkot, Gujarat
            </p>
            <p>Demo content · Contact details await clinic confirmation.</p>
          </footer>
        </div>
      </div>
    </section>
  );
}
