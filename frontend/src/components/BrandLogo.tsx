export function BrandLogo({
  light = false,
  compact = false,
}: {
  light?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#087F8C] text-white shadow-sm ring-1 ring-white/15">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M7.5 12.5H10L11.5 9L13.5 15L15 12.5H16.8"
            stroke="#DDF4EC"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-[15px] font-bold tracking-tight ${
              light ? "text-white" : "text-[#142D42]"
            }`}
          >
            DERMA<span className={light ? "text-[#DDF4EC]" : "text-[#087F8C]"}>WATCH</span>
          </div>
          <div
            className={`text-[10px] font-medium tracking-wider uppercase ${
              light ? "text-slate-300" : "text-slate-500"
            }`}
          >
            Skin Graft Monitoring
          </div>
        </div>
      )}
    </div>
  );
}
