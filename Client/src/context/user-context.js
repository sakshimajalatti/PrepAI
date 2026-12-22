import { createContext } from "react";

// The context object lives in its own (non-component) file so that
// UserContext.jsx exports only a component: React Fast Refresh can then
// hot-reload it without losing state.
export const UserContext = createContext({
    user: null,
    loading: true,
    updateUser: () => {},
    clearUser: () => {},
});
