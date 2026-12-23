import { BagProvider } from "@/components/BagContext";
import BagSheet from "@/components/BagSheet";

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <BagProvider>
      {children}
      <BagSheet />
    </BagProvider>
  );
}
