"use client";

import { useParams } from "next/navigation";
import { BookReader } from "@/components/library/book-reader";

export default function AdminLibraryBookPage() {
  const params = useParams<{ slug: string }>();
  return <BookReader slug={params.slug} basePath="/admin/library" />;
}
