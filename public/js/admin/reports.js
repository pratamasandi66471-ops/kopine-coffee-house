(() => {
  const payloadNode = document.getElementById("reports-json");

  if (!payloadNode) {
    return;
  }

  const fallbackPayload = {
    dailyRevenue: { labels: [], data: [] },
    paymentMethods: { labels: [], data: [] },
    orderStatuses: { labels: [], data: [] },
    topProducts: [],
  };

  let reportData = fallbackPayload;

  try {
    const parsed = JSON.parse(payloadNode.textContent || "{}");
    reportData = {
      ...fallbackPayload,
      ...parsed,
      dailyRevenue: { ...fallbackPayload.dailyRevenue, ...(parsed.dailyRevenue || {}) },
      paymentMethods: { ...fallbackPayload.paymentMethods, ...(parsed.paymentMethods || {}) },
      orderStatuses: { ...fallbackPayload.orderStatuses, ...(parsed.orderStatuses || {}) },
    };
  } catch (_error) {
    reportData = fallbackPayload;
  }

  const makeCurrencyLabel = (value) => {
    return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
  };

  const createLineChart = (canvasId, chartPayload) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") {
      return;
    }

    new Chart(canvas, {
      type: "line",
      data: {
        labels: chartPayload.labels || [],
        datasets: [
          {
            label: "Revenue",
            data: chartPayload.data || [],
            borderColor: "#5b3a28",
            backgroundColor: "rgba(91, 58, 40, 0.16)",
            fill: true,
            tension: 0.35,
            pointRadius: 3,
            pointHoverRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label(context) {
                return makeCurrencyLabel(context.parsed.y);
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback(value) {
                return makeCurrencyLabel(value);
              },
            },
          },
        },
      },
    });
  };

  const createDoughnutChart = (canvasId, chartPayload, colors) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") {
      return;
    }

    new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: chartPayload.labels || [],
        datasets: [
          {
            data: chartPayload.data || [],
            backgroundColor: colors,
            borderColor: "#ffffff",
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
          },
        },
      },
    });
  };

  createLineChart("dailyRevenueChart", reportData.dailyRevenue);
  createDoughnutChart("paymentMethodChart", reportData.paymentMethods, ["#6f4e37", "#b98b63", "#2f7f86"]);
  createDoughnutChart("orderStatusChart", reportData.orderStatuses, [
    "#9ca3af",
    "#3b82f6",
    "#f59e0b",
    "#06b6d4",
    "#22c55e",
    "#ef4444",
  ]);
})();
