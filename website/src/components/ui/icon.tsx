import {
  BarChart3, Building2, CalendarDays, CircleUserRound, Compass, FileText, FlaskConical, Globe, ListChecks, MessageSquareText, Mic, Package, PhoneCall, Sparkles,
  Users, Wallet, type LucideProps,
} from "lucide-react";
import type { IconName } from "@/content/modules";

/** Tooth outline (not in lucide). */
export function ToothIcon(props: LucideProps) {
  const { size = 24, strokeWidth = 1.75, className, ...rest } = props;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden {...(rest as React.SVGProps<SVGSVGElement>)}>
      <path d="M7.5 3.5c-2.4 0-4 1.9-4 4.6 0 2 .8 3.6 1.4 5.3.6 1.8.7 3.7 1.3 5.5.4 1.3 1 2.1 1.8 2.1 1.3 0 1.4-2.3 1.9-4.2.3-1.2.8-2 2.1-2s1.8.8 2.1 2c.5 1.9.6 4.2 1.9 4.2.8 0 1.4-.8 1.8-2.1.6-1.8.7-3.7 1.3-5.5.6-1.7 1.4-3.3 1.4-5.3 0-2.7-1.6-4.6-4-4.6-1.7 0-2.6.9-4.5.9s-2.8-.9-4.5-.9Z" />
    </svg>
  );
}

const MAP = {
  building: Building2, users: Users, calendar: CalendarDays, mic: Mic, listChecks: ListChecks, wallet: Wallet,
  chart: BarChart3, message: MessageSquareText, sparkles: Sparkles, package: Package, userCircle: CircleUserRound,
  phone: PhoneCall, globe: Globe, compass: Compass, flask: FlaskConical, fileText: FileText,
} as const;

export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
  if (name === "tooth") return <ToothIcon {...props} />;
  const C = MAP[name];
  return <C aria-hidden strokeWidth={1.75} {...props} />;
}
