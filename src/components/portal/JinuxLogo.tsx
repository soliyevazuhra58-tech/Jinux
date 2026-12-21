interface JinuxLogoProps {
  className?: string;
}

export function JinuxLogo({ className = 'h-6 w-6 text-slate-900' }: JinuxLogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M13.32 2.59A9.5 9.5 0 0 1 21.49 12.33L15.24 13.58A3.6 3.6 0 0 0 13.91 8.95Z" />
      <path d="M19.49 17.85A9.5 9.5 0 0 1 6.97 20.06L9.02 14.01A3.6 3.6 0 0 0 13.69 15.18Z" />
      <path d="M3.19 15.56A9.5 9.5 0 0 1 7.54 3.61L11.75 8.41A3.6 3.6 0 0 0 8.4 11.87Z" />
    </svg>
  );
}
