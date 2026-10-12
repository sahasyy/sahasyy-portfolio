export type IconName = "arrow" | "mail" | "close" | "play" | "pause" | "left" | "right" | "github" | "linkedin" | "resume";

export function Icon({ name = "arrow", size = 16 }: { name?: IconName; size?: number }) {
  const paths = {
    arrow: <><path d="M5 11h12M12 6l5 5-5 5" /></>,
    mail: <><rect x="3" y="5" width="16" height="12" rx="1" /><path d="m3 6 8 6 8-6" /></>,
    close: <path d="m5 5 12 12M17 5 5 17" />,
    play: <path d="m7 4 11 7-11 7Z" />,
    pause: <><path d="M8 5v12M14 5v12" /></>,
    left: <><path d="M17 11H5m5-5-5 5 5 5" /></>,
    right: <><path d="M5 11h12m-5-5 5 5-5 5" /></>,
    github: <path d="M8.3 18.4c-3.6 1.1-3.6-1.8-5-2.2m10 4.1v-2.8a2.4 2.4 0 0 0-.7-1.9c2.3-.3 4.7-1.1 4.7-5a3.9 3.9 0 0 0-1.1-2.7 3.6 3.6 0 0 0-.1-2.7s-.9-.3-2.9 1.1a10 10 0 0 0-5.2 0C6 4.9 5.1 5.2 5.1 5.2A3.6 3.6 0 0 0 5 7.9a3.9 3.9 0 0 0-1.1 2.7c0 3.9 2.4 4.7 4.7 5a2.4 2.4 0 0 0-.7 1.9v2.8" />,
    linkedin: <><rect x="3.5" y="3.5" width="15" height="15" rx="2" /><path d="M7.5 10v5M7.5 7.3v.01M10.8 15v-5M10.8 12.4a2.3 2.3 0 0 1 4.4-1v3.6" /></>,
    resume: <><path d="M6 3.5h7l3.5 3.5v11.5H6Z" /><path d="M13 3.5V7h3.5M8.5 11h5.5M8.5 14h5.5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
