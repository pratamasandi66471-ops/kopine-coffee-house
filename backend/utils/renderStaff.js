export const renderStaff = (res, view, options = {}) => {
  return res.render(view, {
    title: options.title || "Staff Panel",
    bodyClass: "staff-page",
    layoutType: "staff",
    activePage: options.activePage || "",
    currentUser: res.locals.currentUser,
    csrfToken: res.locals.csrfToken,
    ...options,
  });
};
