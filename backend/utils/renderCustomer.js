export const renderCustomer = (res, view, options = {}) => {
  return res.render(view, {
    layout: "layouts/base",

    title: options.title || "Coffee Shop",
    bodyClass: options.bodyClass || "",
    layoutType: "main",

    successMessage: null,
    errorMessage: null,
    warningMessage: null,
    infoMessage: null,

    currentUser: res.locals.currentUser,
    ...options,
  });
};
