import { HostShell } from "@/components/host/host-shell";
import { ReportProblemButton } from "@/components/monitoring/report-problem-button";
import "../tutor/tutor-theme.css";

export default function HostLayout({ children }: { children: React.ReactNode }) {
  return (
    <HostShell>
      {children}
      <ReportProblemButton />
    </HostShell>
  );
}
