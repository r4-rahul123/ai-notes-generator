import { SignIn } from "@clerk/nextjs";
import { BrandLogo } from "@/components/BrandLogo";

export default function Page() {
  return (
    <div className="flex flex-col justify-center items-center py-14 px-4 gap-6">
      <BrandLogo iconSize={38} subtitle="study workspace" />
      <SignIn />
    </div>
  );
}
