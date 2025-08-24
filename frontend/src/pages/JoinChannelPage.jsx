import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useChannelStore } from "../store/useChannelStore";
import { Loader } from "lucide-react";

export default function JoinChannelPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { joinByToken } = useChannelStore();

  useEffect(() => {
    (async () => {
      await joinByToken(token);
      navigate("/", { replace: true });
    })();
  }, [token]);

  return (
    <div className="h-screen flex items-center justify-center">
      <div className="flex items-center gap-2 text-base-content/70">
        <Loader className="size-5 animate-spin" />
        <span>Joining channel…</span>
      </div>
    </div>
  );
}
