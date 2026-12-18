import { createStateContext } from "@/context/createStateContext";

const { Provider, useValue } = createStateContext("MlaSearch", (): {
  search: string;
  partyFilter: string;
  districtFilter: string;
} => ({
  search: "",
  partyFilter: "all",
  districtFilter: "all",
}));

export const MlaSearchProvider = Provider;
export const useMlaSearch = useValue;
