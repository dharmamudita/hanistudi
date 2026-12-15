import { ProtectedPage, type PageProps } from "@/components/protected-page";
export default function Page(props: PageProps) {
  return <ProtectedPage {...props} admin={false} />;
}
