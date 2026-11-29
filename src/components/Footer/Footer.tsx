export function Footer() {
  return (
    <footer className="border-t border-emerald-800/40 bg-[#061812] text-emerald-100">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-900/70">
            <span className="h-3 w-3 rounded-full border-2 border-emerald-300" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-white">
            O2CITY
          </span>
        </div>

        <p className="text-sm font-medium text-emerald-200/85">
          Know Your Air. Live Better.
        </p>
      </div>
    </footer>
  );
}
