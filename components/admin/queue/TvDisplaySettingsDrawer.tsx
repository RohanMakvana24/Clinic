"use client";

import {
  ExternalLink,
  Maximize2,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import {
  Button,
  FormField,
  Input,
  Select,
  SideDrawer,
} from "@/components/admin/ui";
import {
  DEFAULT_FOOTER_MESSAGES,
  DEFAULT_TV_DISPLAY_PREFS,
  getDisplayPrefsServerSnapshot,
  playNotificationChime,
  readDisplayPrefs,
  speakTokenAnnouncement,
  subscribeDisplayPrefs,
  unlockDisplayAudio,
  writeDisplayPrefs,
  type AnnouncementLanguage,
  type DisplayTheme,
} from "@/lib/admin-display";

type TvDisplaySettingsDrawerProps = {
  open: boolean;
  onClose: () => void;
  onRequestFullscreen?: () => void;
  hideOpenLink?: boolean;
};

export function TvDisplaySettingsDrawer({
  open,
  onClose,
  onRequestFullscreen,
  hideOpenLink = false,
}: TvDisplaySettingsDrawerProps) {
  const prefs = useSyncExternalStore(
    subscribeDisplayPrefs,
    readDisplayPrefs,
    getDisplayPrefsServerSnapshot,
  );
  const [newMessage, setNewMessage] = useState("");

  const update = (patch: Partial<typeof prefs>) => {
    writeDisplayPrefs({ ...prefs, ...patch });
  };

  const handleAddMessage = () => {
    const clean = newMessage.trim();
    if (!clean) return;
    update({ footerMessages: [...prefs.footerMessages, clean] });
    setNewMessage("");
  };

  const handleRemoveMessage = (index: number) => {
    const next = prefs.footerMessages.filter((_, i) => i !== index);
    update({
      footerMessages: next.length > 0 ? next : [...DEFAULT_FOOTER_MESSAGES],
    });
  };

  const handleTestAudio = async () => {
    unlockDisplayAudio();
    if (prefs.chimeEnabled) {
      await playNotificationChime(prefs.volume);
    }
    if (prefs.voiceEnabled) {
      window.setTimeout(() => {
        speakTokenAnnouncement(24, prefs.language, prefs.volume, prefs.roomLabel);
      }, 450);
    }
  };

  const handleLaunchFullscreen = () => {
    if (onRequestFullscreen) {
      onRequestFullscreen();
      return;
    }
    window.open("/admin/queue/display", "_blank", "noopener,noreferrer");
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="TV Display Settings"
      description="Changes save automatically and sync live to open waiting room displays."
      widthClass="max-w-[460px]"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCcw}
            onClick={() => writeDisplayPrefs({ ...DEFAULT_TV_DISPLAY_PREFS })}
          >
            Reset Defaults
          </Button>
          <div className="flex items-center gap-2">
            {!hideOpenLink && (
              <a
                href="/admin/queue/display"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#046c4b]/30 bg-[#edf6f2] px-3 text-[12.5px] font-semibold text-[#046c4b] hover:bg-[#e1f1ea]"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>Open Display</span>
              </a>
            )}
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 text-[13px]">
        {/* Fullscreen Launch */}
        <Button
          variant="outline"
          icon={Maximize2}
          onClick={handleLaunchFullscreen}
          className="w-full"
        >
          {onRequestFullscreen
            ? "Toggle Fullscreen Mode"
            : "Launch Fullscreen Display in New Tab"}
        </Button>

        {/* Display Theme */}
        <FormField label="Display Theme" htmlFor="tv-theme">
          <div id="tv-theme" className="grid grid-cols-2 gap-2">
            {(["light", "dark"] as DisplayTheme[]).map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => update({ theme })}
                className={`h-9 cursor-pointer rounded-lg border text-[12.5px] font-medium capitalize transition-colors ${
                  prefs.theme === theme
                    ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                    : "border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                }`}
              >
                {theme === "light" ? "Light (Emerald & White)" : "Dark (Waiting Room)"}
              </button>
            ))}
          </div>
        </FormField>

        {/* Consultation Room Label */}
        <FormField label="Consultation Room Label" htmlFor="tv-room">
          <Input
            id="tv-room"
            value={prefs.roomLabel}
            onChange={(e) => update({ roomLabel: e.target.value })}
            placeholder="e.g., Consultation Room 1"
          />
        </FormField>

        {/* Announcement Language */}
        <FormField label="Announcement Language" htmlFor="tv-lang">
          <Select
            id="tv-lang"
            value={prefs.language}
            onChange={(e) =>
              update({ language: e.target.value as AnnouncementLanguage })
            }
            options={[
              { value: "en", label: "English" },
              { value: "gu", label: "Gujarati (ગુજરાતી)" },
              { value: "hi", label: "Hindi (हिन्दी)" },
            ]}
          />
        </FormField>

        {/* Audio Controls */}
        <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#162123]">
              Audio &amp; Announcements
            </span>
            <Button
              variant="outline"
              size="sm"
              icon={Volume2}
              onClick={handleTestAudio}
              className="h-7 px-2.5 text-[11.5px]"
            >
              Test Sound
            </Button>
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={prefs.voiceEnabled}
              onChange={(e) => update({ voiceEnabled: e.target.checked })}
              className="admin-checkbox"
            />
            <span className="font-medium text-[#162123]">
              Enable voice announcement (SpeechSynthesis)
            </span>
          </label>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={prefs.chimeEnabled}
              onChange={(e) => update({ chimeEnabled: e.target.checked })}
              className="admin-checkbox"
            />
            <span className="font-medium text-[#162123]">
              Enable notification chime
            </span>
          </label>

          <div className="pt-1">
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="text-[#526063]">Volume</span>
              <span className="font-mono font-semibold text-[#162123] tabular-nums">
                {Math.round(prefs.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(prefs.volume * 100)}
              onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
              aria-label="Announcement volume"
              className="h-2 w-full cursor-pointer accent-[#046c4b]"
            />
          </div>
        </div>

        {/* Upcoming Token Count & Wait Estimates */}
        <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
          <FormField label="Upcoming Tokens Shown" htmlFor="tv-upcoming-count">
            <Select
              id="tv-upcoming-count"
              value={String(prefs.upcomingCount)}
              onChange={(e) => update({ upcomingCount: Number(e.target.value) })}
              options={[3, 4, 5, 6, 7, 8].map((n) => ({
                value: String(n),
                label: `Show next ${n} tokens`,
              }))}
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={prefs.showWaitEstimates}
              onChange={(e) => update({ showWaitEstimates: e.target.checked })}
              className="admin-checkbox"
            />
            <span className="font-medium text-[#162123]">
              Show estimated waiting times
            </span>
          </label>
        </div>

        {/* Footer Announcement Messages */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#162123]">
              Scrolling Footer Messages (EN / GU)
            </span>
            <button
              type="button"
              onClick={() =>
                update({ footerMessages: [...DEFAULT_FOOTER_MESSAGES] })
              }
              className="cursor-pointer text-[11.5px] font-medium text-[#046c4b] hover:underline"
            >
              Restore defaults
            </button>
          </div>

          <ul className="space-y-1.5">
            {prefs.footerMessages.map((msg, idx) => (
              <li
                key={`${msg}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-white px-3 py-1.5 text-[12px]"
              >
                <span className="min-w-0 flex-1 truncate text-[#2c383b]">{msg}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveMessage(idx)}
                  aria-label="Remove footer message"
                  className="grid size-6 shrink-0 cursor-pointer place-items-center rounded text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <div className="flex gap-2">
            <Input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddMessage();
                }
              }}
              placeholder="Add English or Gujarati notice..."
            />
            <Button
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={handleAddMessage}
              className="shrink-0"
            >
              Add
            </Button>
          </div>
        </div>
      </div>
    </SideDrawer>
  );
}
