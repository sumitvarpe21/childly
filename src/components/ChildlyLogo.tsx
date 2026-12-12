import Image from "next/image";
import Link from "next/link";

interface ChildlyLogoProps {
  size?: "sm" | "md";
  showText?: boolean;
  interactive?: boolean;
}

export function ChildlyLogo({
  size = "md",
  showText = true,
  interactive = true,
}: ChildlyLogoProps) {
  const imgSize = size === "sm" ? "h-9 w-auto" : "h-10 w-auto";
  const textSize = size === "sm" ? "text-base" : "text-xl";

  const content = (
    <>
      <Image
        src="/logo.png"
        alt="childly logo"
        width={40}
        height={63}
        priority
        className={`${imgSize} object-contain drop-shadow-sm transition-transform ${
          interactive ? "group-hover:scale-105" : ""
        }`}
      />
      {showText && (
        <span
          className={`${textSize} font-extrabold tracking-tight text-stone-900`}
        >
          childly
        </span>
      )}
    </>
  );

  if (!interactive) {
    return (
      <div className="inline-flex shrink-0 items-center gap-2">{content}</div>
    );
  }

  return (
    <Link
      href="/"
      title="Go to childly homepage"
      className="group inline-flex shrink-0 items-center gap-2 transition hover:opacity-90"
    >
      {content}
    </Link>
  );
}
