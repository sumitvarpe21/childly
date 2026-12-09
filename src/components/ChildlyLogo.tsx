import Image from "next/image";
import Link from "next/link";

interface ChildlyLogoProps {
  size?: "sm" | "md";
  showText?: boolean;
}

export function ChildlyLogo({
  size = "md",
  showText = true,
}: ChildlyLogoProps) {
  const imgSize = size === "sm" ? "h-9 w-auto" : "h-10 w-auto";
  const textSize = size === "sm" ? "text-base" : "text-xl";

  return (
    <Link
      href="/"
      title="Go to childly homepage"
      className="group inline-flex shrink-0 items-center gap-2 transition hover:opacity-90"
    >
      <Image
        src="/logo.png"
        alt="childly logo"
        width={40}
        height={63}
        priority
        className={`${imgSize} object-contain drop-shadow-sm transition-transform group-hover:scale-105`}
      />
      {showText && (
        <span
          className={`${textSize} font-extrabold tracking-tight text-stone-900`}
        >
          childly
        </span>
      )}
    </Link>
  );
}
