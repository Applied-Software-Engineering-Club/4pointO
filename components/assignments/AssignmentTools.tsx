import { campusDate } from "@/utils/demo/visit";
import { demoDashboard } from "@/utils/demo/fixtures";
import { isLocalPreview } from "@/utils/preview";
import { getAuthUser } from "@/utils/supabase/server";
import { AssignmentHost } from "./AssignmentHost";

/** Adding, editing and undoing assignments, on every screen: saved to the account, or kept with the sample student. */
export async function AssignmentTools() {
  if (isLocalPreview()) return <AssignmentHost owner="demo" sample={{ namespace: "4pointo.demo.v1", today: demoDashboard.date }} />;
  const user = await getAuthUser();
  return user
    ? <AssignmentHost owner={user.id} />
    : <AssignmentHost owner="visitor" sample={{ namespace: "4pointo.sample.v1", today: campusDate() }} />;
}
