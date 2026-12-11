"use client";

interface AetherEmblemIconProps {
  className?: string;
}

/**
 * Official Aether Air Brand Monogram (Aero Yellow #F2B705 "A" + Pure White #F8FAFC
 * dual sweeping contrails + Aero Yellow #F2B705 ascending jet silhouette).
 */
export function AetherEmblemIcon({
  className = "h-8 w-8",
}: AetherEmblemIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="70 72 380 364"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Aero Yellow Geometric "A" Monogram (#F2B705) */}
      <path
        d="M254 88L128 326C146 318 176 306 205 292L254 192L284 252C301 238 318 224 333 209L254 88Z"
        fill="#F2B705"
      />
      <path
        d="M114 366L92 414C144 410 198 386 248 340C208 358 158 369 114 366Z"
        fill="#F2B705"
      />
      <path
        d="M342 268C327 286 310 306 294 328L334 402C352 411 372 415 394 414L342 268Z"
        fill="#F2B705"
      />

      {/* Primary Outer Sweeping Contrail Ribbon (#F8FAFC Pure White) */}
      <path
        d="M158 232C110 264 82 308 98 336C116 367 194 344 268 286C305 257 336 225 360 196C330 220 293 248 252 274C185 316 132 332 121 314C112 299 128 266 158 232Z"
        fill="#F8FAFC"
      />

      {/* Secondary Inner Sweeping Contrail Ribbon (#F8FAFC Pure White) */}
      <path
        d="M236 414C244 358 274 300 318 250C336 229 354 211 370 198C352 219 332 246 313 276C285 320 267 368 274 414H236Z"
        fill="#F8FAFC"
      />

      {/* Ascending Commercial Jet Silhouette (#F2B705 Aero Yellow) */}
      <path
        d="M432 114C422 117 404 127 386 143L334 148L320 160L366 168L348 186L328 186L318 196L342 200L348 224L358 214L358 194L376 176L386 222L398 208L402 158C417 140 428 124 432 114Z"
        fill="#F2B705"
      />
    </svg>
  );
}

interface AetherHeaderLogoProps {
  showTagline?: boolean;
}

/**
 * Primary Website Header Logo Lockup following Brand Identity System Spec 01:
 * Emblem + "AETHER" (#F8FAFC) + "AIR" (#F2B705) + "SPATIAL AVIATION PLATFORM" sub-label.
 */
export function AetherHeaderLogo({
  showTagline = true,
}: AetherHeaderLogoProps) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <AetherEmblemIcon className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-1.5 font-sans text-[13px] font-extrabold tracking-[0.14em] uppercase sm:text-[15px]">
          <span className="text-[#F8FAFC]">AETHER</span>
          <span className="text-[#F2B705]">AIR</span>
        </div>
        {showTagline && (
          <span className="mt-1 hidden font-mono text-[8px] font-medium tracking-[0.23em] text-[#CBD5E1]/85 uppercase sm:block">
            SPATIAL AVIATION PLATFORM
          </span>
        )}
      </div>
    </div>
  );
}
