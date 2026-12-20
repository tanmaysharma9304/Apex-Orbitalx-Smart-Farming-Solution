import { createContext, useContext } from "react";

// Filled by <FieldsProvider>. In its own file so the storage hook can use it.
export const FieldsContext = createContext(null);
export const useActiveField = () => useContext(FieldsContext)?.active ?? "f1";
