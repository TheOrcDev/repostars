import Image from "next/image";
import desktop from "@/public/sky-desktop.webp";
import phone from "@/public/sky-phone.webp";

export function Landscape() {
  // Let the browser pick one composition before starting the high-priority
  // request. Preloading the desktop fallback would also fetch it on phones.
  return (
    <picture aria-hidden className="landscape">
      <source media="(max-width: 640px)" srcSet={phone.src} />
      <Image
        alt=""
        fetchPriority="high"
        fill
        loading="eager"
        sizes="100vw"
        src={desktop}
        unoptimized
      />
    </picture>
  );
}
