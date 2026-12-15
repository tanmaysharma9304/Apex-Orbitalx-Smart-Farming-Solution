import StagePage from "../../components/lifecycle/StagePage";
import stage from "./stage";

// This stage's own panels go inside <StagePage> when they are built.
function Page({ onNavigate }) {
  return <StagePage stage={stage} onNavigate={onNavigate} />;
}

export default Page;
