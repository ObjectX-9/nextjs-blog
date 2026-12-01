import { createContext } from "react";

export const OpenArticleContentContext = createContext<(() => void) | null>(null);
