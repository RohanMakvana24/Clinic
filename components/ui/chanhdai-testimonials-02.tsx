"use client";

// Testimonials 02 — chanhdai.com (https://github.com/ncdai/chanhdai.com) by ncdai. MIT License.
import FastMarquee, {
  type MarqueeProps as FastMarqueeProps,
} from "react-fast-marquee";
import { BadgeCheck } from "lucide-react";
import { type ComponentProps, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type MarqueeProps = HTMLAttributes<HTMLDivElement>;

export const Marquee = ({ className, ...props }: MarqueeProps) => (
  <div
    className={cn("relative w-full overflow-hidden", className)}
    {...props}
  />
);

export type MarqueeContentProps = FastMarqueeProps;

export const MarqueeContent = ({
  loop = 0,
  autoFill = true,
  pauseOnHover = true,
  speed = 34,
  ...props
}: MarqueeContentProps) => (
  <FastMarquee
    autoFill={autoFill}
    loop={loop}
    pauseOnHover={pauseOnHover}
    speed={speed}
    {...props}
  />
);

export type MarqueeFadeProps = HTMLAttributes<HTMLDivElement> & {
  side: "left" | "right";
};

export const MarqueeFade = ({
  className,
  side,
  ...props
}: MarqueeFadeProps) => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute top-0 bottom-0 z-10 h-full w-16 sm:w-28 from-[var(--surface-visit)] to-transparent",
      side === "left" ? "left-0 bg-gradient-to-r" : "right-0 bg-gradient-to-l",
      className,
    )}
    {...props}
  />
);

export type MarqueeItemProps = HTMLAttributes<HTMLDivElement>;

export const MarqueeItem = ({ className, ...props }: MarqueeItemProps) => (
  <div
    className={cn("mx-2 flex-shrink-0 object-contain", className)}
    {...props}
  />
);

export function Testimonial({ className, ...props }: ComponentProps<"figure">) {
  return (
    <figure
      data-slot="testimonial"
      className={cn("flex h-full flex-col justify-between", className)}
      {...props}
    />
  );
}

export function TestimonialQuote({
  className,
  ...props
}: ComponentProps<"blockquote">) {
  return (
    <blockquote
      data-slot="testimonial-quote"
      className={cn(
        "grow px-5 py-4 text-[15px] leading-[1.6] text-pretty text-[var(--brand-charcoal)]",
        className,
      )}
      {...props}
    />
  );
}

export function TestimonialAuthor({
  className,
  ...props
}: ComponentProps<"figcaption">) {
  return (
    <figcaption
      data-slot="testimonial-author"
      className={cn(
        "grid grid-cols-[auto_1fr] grid-rows-2 items-center gap-x-3.5 px-5 pt-1 pb-4",
        className,
      )}
      {...props}
    />
  );
}

export function TestimonialAvatar({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="testimonial-avatar"
      className={cn("relative row-span-2 size-9 shrink-0", className)}
      {...props}
    />
  );
}

export function TestimonialAvatarImg({
  className,
  src,
  alt,
  ...props
}: ComponentProps<"img">) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-slot="testimonial-avatar-img"
      referrerPolicy="no-referrer"
      className={cn("size-9 rounded-full object-cover select-none", className)}
      src={src}
      alt={alt}
      {...props}
    />
  );
}

export function TestimonialAvatarRing({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="testimonial-avatar-ring"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-black/10",
        className,
      )}
      {...props}
    />
  );
}

export function TestimonialAuthorName({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="testimonial-author-name"
      className={cn(
        "flex items-center gap-1.5 text-sm leading-tight font-semibold text-[var(--brand-charcoal)]",
        className,
      )}
      {...props}
    />
  );
}

export function TestimonialAuthorTagline({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="testimonial-author-tagline"
      className={cn(
        "text-xs leading-snug text-balance text-[var(--ink-soft)]",
        className,
      )}
      {...props}
    />
  );
}

export function TestimonialVerifiedBadge({
  className,
  children,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="testimonial-verified-badge"
      className={cn(
        "inline-flex items-center text-[var(--brand-emerald)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        className,
      )}
      aria-hidden
      {...props}
    >
      {children ?? <BadgeCheck />}
    </span>
  );
}

export type TestimonialType = {
  /** Optional URL to the person's profile picture or avatar image */
  authorAvatar?: string;
  /** Initials used when no avatar photo URL is provided */
  authorInitials?: string;
  /** Soft tint class for initials avatar */
  avatarTone?: string;
  /** Full display name of the person giving the testimonial */
  authorName: string;
  /** Short tagline, care area, or location */
  authorTagline: string;
  /** Optional category used for filtering */
  category?: string;
  /** Optional link to the review source */
  url?: string;
  /** Whether to show a verified icon beside the name */
  verified?: boolean;
  /** The testimonial text content or recommendation message */
  quote: string;
};

export function TestimonialList({
  direction,
  data,
  play = true,
  speed = 32,
  selectedName,
  onSelect,
}: {
  direction?: "right" | "left";
  data: TestimonialType[];
  play?: boolean;
  speed?: number;
  selectedName?: string | null;
  onSelect?: (item: TestimonialType) => void;
}) {
  return (
    <Marquee>
      <MarqueeFade side="left" />
      <MarqueeFade side="right" />

      <MarqueeContent direction={direction} play={play} speed={speed}>
        {data.map((item) => {
          const isSelected = selectedName === item.authorName;
          const cardInner = <TestimonialItem {...item} />;

          return (
            <MarqueeItem
              key={`${item.authorName}-${item.authorTagline}`}
              className="mx-0 h-full w-[310px] sm:w-[344px] border-r border-[#dfd3bc]"
            >
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  aria-pressed={isSelected}
                  className={cn(
                    "block h-full w-full text-left transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-emerald)]",
                    isSelected
                      ? "bg-[#fffdf8]"
                      : "bg-[#faf5ea]/60 hover:bg-[#fffdf8]",
                  )}
                >
                  {cardInner}
                </button>
              ) : item.url ? (
                <a
                  className="block h-full bg-[#faf5ea]/60 transition-colors duration-200 hover:bg-[#fffdf8]"
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cardInner}
                </a>
              ) : (
                <div className="block h-full bg-[#faf5ea]/60">{cardInner}</div>
              )}
            </MarqueeItem>
          );
        })}
      </MarqueeContent>
    </Marquee>
  );
}

function TestimonialItem({
  authorAvatar,
  authorInitials,
  avatarTone,
  authorName,
  authorTagline,
  verified,
  quote,
}: TestimonialType) {
  const initials =
    authorInitials ??
    authorName
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <Testimonial>
      <TestimonialQuote className="min-h-[96px]">
        <p>“{quote}”</p>
      </TestimonialQuote>

      <TestimonialAuthor>
        <TestimonialAvatar>
          {authorAvatar ? (
            <TestimonialAvatarImg src={authorAvatar} alt={authorName} />
          ) : (
            <div
              className={cn(
                "grid size-9 place-items-center rounded-full text-xs font-bold tracking-wide select-none",
                avatarTone ?? "bg-[#e2ede6] text-[#046c4b]",
              )}
              aria-hidden
            >
              {initials}
            </div>
          )}
          <TestimonialAvatarRing />
        </TestimonialAvatar>

        <TestimonialAuthorName>
          <span className="truncate">{authorName}</span>
          {verified && <TestimonialVerifiedBadge />}
        </TestimonialAuthorName>
        <TestimonialAuthorTagline>{authorTagline}</TestimonialAuthorTagline>
      </TestimonialAuthor>
    </Testimonial>
  );
}

export default function Testimonials02({
  title = "Trusted by families in Rajkot",
  subtitle = "Quiet experiences shared by patients visiting Aastha Clinic for everyday and long-term care.",
  row1 = [],
  row2 = [],
  play = true,
}: {
  title?: string;
  subtitle?: string;
  row1?: TestimonialType[];
  row2?: TestimonialType[];
  play?: boolean;
}) {
  return (
    <div className="max-w-screen overflow-x-clip">
      <div className="mx-auto max-w-[var(--content-width)] px-[var(--page-gutter)]">
        <div className="border-x border-[#dfd3bc] py-10">
          <h2 className="reviews-rule ml-5 text-3xl font-medium tracking-tight text-[var(--brand-charcoal)]">
            {title}
          </h2>
          <p className="p-5 text-base text-balance text-[var(--ink-soft)]">
            {subtitle}
          </p>
          <div className="reviews-marquee-band">
            <TestimonialList data={row1} play={play} />
            <div className="reviews-rule reviews-gap-row" />
            <TestimonialList data={row2} direction="right" play={play} />
          </div>
        </div>
      </div>
    </div>
  );
}
