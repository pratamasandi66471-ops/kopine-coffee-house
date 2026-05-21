export const adminDefaults = {
  products: [],
  categories: [],
  orders: [],
  reports: [],
  users: [],
  currentStatus: "all",
  totalRevenue: 0,
  totalOrders: 0,
  selectedMonth: new Date().getMonth() + 1,
  selectedYear: new Date().getFullYear(),
  monthlyRevenue: [],
  salesData: [],
  chart: {
    labels: [],
    data: [],
  },
};

export const renderAdmin = (res, view, options = {}) => {
  return res.render(view, {
    title: options.title || "Admin Panel",
    bodyClass: "admin-page",
    layoutType: "admin",
    activePage: options.activePage || "",
    currentUser: res.locals.currentUser,
    csrfToken: res.locals.csrfToken,
    ...options,
  });
};
