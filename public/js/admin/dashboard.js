(() => {
  const chartDataNode = document.getElementById("dashboard-chart-json");
  if (!chartDataNode) {
    return;
  }

  const fallbackData = {
    labels: [],
    data: [],
  };

  let chartPayload = fallbackData;

  try {
    const parsed = JSON.parse(chartDataNode.textContent || "{}");
    chartPayload = {
      labels: Array.isArray(parsed.labels) ? parsed.labels : fallbackData.labels,
      data: Array.isArray(parsed.data) ? parsed.data : fallbackData.data,
    };
  } catch (_error) {
    chartPayload = fallbackData;
  }

  const canvas = document.getElementById("dashboardRevenueChart");
  if (!canvas || typeof Chart === "undefined") {
    return;
  }

  const formatCurrency = (value) => {
    return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
  };

  new Chart(canvas, {
    type: "line",
    data: {
      labels: chartPayload.labels,
      datasets: [
        {
          label: "Revenue",
          data: chartPayload.data,
          borderColor: "#6f4e37",
          backgroundColor: "rgba(111, 78, 55, 0.16)",
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: "#6f4e37",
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
              return formatCurrency(context.parsed.y);
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: "#866a56",
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            color: "rgba(161, 130, 104, 0.18)",
          },
          ticks: {
            color: "#866a56",
            callback(value) {
              return formatCurrency(value);
            },
          },
        },
      },
    },
  });
})();

