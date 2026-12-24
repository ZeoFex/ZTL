"use client";

import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { RecordingsLibrary } from "@/components/recordings/recordings-library";

export default function HostRecordingsPage() {
  return (
    <>
      <TutorPageHeader
        title="Recordings"
        description="Recordings of your classes. They are yours: you can watch and download them, and students in the course can watch them on ZTL."
      />
      <RecordingsLibrary mode="host" allowUpload />
    </>
  );
}
