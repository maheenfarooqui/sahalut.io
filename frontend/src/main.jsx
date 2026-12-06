import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import App from "./App";
import AuthProvider from "./context/AuthProvider";
import SocketProvider from "./context/SocketProvider";
import ErrorBoundary from "./components/common/ErrorBoundary";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => !error?.response && count < 1, // sirf network error par ek retry
    },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AuthProvider>
            <SocketProvider>
              <App />
              <Toaster
                position="top-right"
                toastOptions={{ style: { fontFamily: "inherit", fontWeight: 600, color: "#f7f7f8", background: "#141416", border: "1px solid #2e2e33" }, success: { iconTheme: { primary: "#c8f53c", secondary: "#000" } } }}
              />
            </SocketProvider>
          </AuthProvider>
        </BrowserRouter>
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>
);
