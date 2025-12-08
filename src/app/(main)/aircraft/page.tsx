import { PageHeader } from "@/components/common/page-header";

export default function AircraftPage() {
  return (
    <div className="flex flex-col gap-4 p-4 w-full h-full">
      <PageHeader
        title="Fleet management"
        description="Integrated management of all aircraft data"
      ></PageHeader>
      <div className="flex-1 rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        {/* 🟩 Content goes here */}
      </div>
    </div>
  );
}
