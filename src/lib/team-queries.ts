import { queryOptions } from "@tanstack/react-query";
import { getPitchSnackTeamContact, getTeamWorkspace } from "./team.functions";

export const teamWorkspaceQuery = queryOptions({
  queryKey: ["control-team-workspace"],
  queryFn: () => getTeamWorkspace(),
  staleTime: 0,
});

export const pitchSnackTeamContactQuery = queryOptions({
  queryKey: ["pitchsnack-team-contact"],
  queryFn: () => getPitchSnackTeamContact(),
  staleTime: 0,
  refetchInterval: 30_000,
});
