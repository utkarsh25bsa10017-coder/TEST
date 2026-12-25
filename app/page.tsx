import { Hold } from "@/components/Hold";
import { Today } from "@/components/Today";
import { rehearsal } from "@/lib/data";

export default function Page() {
  return (
    <Hold>
      <Today rehearsal={rehearsal} />
    </Hold>
  );
}
