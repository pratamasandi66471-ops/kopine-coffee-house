export const isApiRequest = (req) => {
  if (req.originalUrl.startsWith("/api")) {
    return true;
  }

  const acceptHeader = String(req.headers.accept || "").toLowerCase();
  return acceptHeader.includes("application/json");
};
