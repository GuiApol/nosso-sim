"use client";

import { Gift as GiftIcon, ImageOff } from "lucide-react";
import { useEffect, useState } from "react";

export function Thumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-[#999]">
        {src ? (
          <>
            <ImageOff aria-hidden="true" className="h-8 w-8" />
            <span className="text-xs">A foto não carregou</span>
          </>
        ) : (
          <GiftIcon aria-hidden="true" className="h-10 w-10 text-[#6d1f32]/30" />
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-contain p-4"
    />
  );
}
